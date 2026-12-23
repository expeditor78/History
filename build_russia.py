"""Собирает краткие пересказы истории России и обновляет общий офлайн-кеш."""
import json
from html import escape
from pathlib import Path
from urllib.parse import quote

from build_rus import write_sw

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'site/russia'
TITLE = 'История России'
ROMANS = ('I', 'II', 'III')
BACK_SVG = ('<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">'
            '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" '
            'stroke-linecap="round" stroke-linejoin="round"/></svg>')


def topbar(back_href, back_label, small, big, actions=''):
    return (f'<header class="r-top" id="r-top"><a class="r-top-back" href="{back_href}" aria-label="{back_label}">{BACK_SVG}</a>'
            f'<div class="r-top-t"><small>{small}</small><b>{big}</b></div>'
            f'<div class="r-top-act">{actions}</div><i class="r-prog" id="r-prog" aria-hidden="true"></i></header>')


def label(lesson):
    return f'§ {lesson["number"]}. {lesson["title"]}'


def filename(lesson):
    return f'{int(lesson["number"].split("–")[0]):02d}.html'


def paragraphs(text):
    chunks = [part.strip() for part in text.split('\n\n') if part.strip()]
    return '\n'.join(f'<p>{escape(chunk)}</p>' for chunk in chunks)


def check(pair):
    question, answer = pair
    return f'<details><summary>Проверь себя: {escape(question)}</summary><div class="dbody">{paragraphs(answer)}</div></details>'


def cheat_sheet(lesson):
    dates = lesson.get('dates') or []
    terms = lesson.get('terms') or []
    if not dates and not terms:
        return ''
    blocks = []
    if dates:
        items = '\n'.join(f'<li><b>{escape(d)}</b> — {escape(ev)}</li>' for d, ev in dates)
        blocks.append(f'<h3>Главные даты</h3><ul class="russia-list">{items}</ul>')
    if terms:
        items = '\n'.join(f'<li><b>{escape(t)}</b> — {escape(m)}</li>' for t, m in terms)
        blocks.append(f'<h3>Словарь на человеческом</h3><ul class="russia-list">{items}</ul>')
    return f'<details class="russia-cheat"><summary>📌 Шпаргалка: главные даты и слова</summary><div class="dbody">{"".join(blocks)}</div></details>'


def render_section(i, sec, meta=None):
    heading, text = sec[0], sec[1]
    fact = sec[2] if len(sec) > 2 and sec[2] else ''
    fact_html = (f'\n<div class="callout"><span class="ico" aria-hidden="true">💡</span>'
                 f'<div><p><b>Любопытная деталь.</b> {escape(fact)}</p></div></div>'
                 if fact else '')
    tldr_html = ''
    tldr = (meta or {}).get('tldr')
    if tldr:
        if isinstance(tldr, list):
            items = ''.join(f'<li>{escape(str(item))}</li>' for item in tldr if str(item).strip())
            if items:
                tldr_html = f'\n<div class="russia-tldr"><b>Коротко:</b><ul>{items}</ul></div>'
        elif isinstance(tldr, str) and tldr.strip():
            tldr_html = f'\n<div class="russia-tldr"><p>{escape(tldr.strip())}</p></div>'
    return (
        f'<section class="history-part" data-part-idx="{i}">'
        f'<h2 tabindex="-1"><span class="r-num">{i + 1}</span>{escape(heading)}</h2>{tldr_html}\n'
        f'{paragraphs(text)}{fact_html}\n'
        f'<div class="russia-check-slot" data-part-idx="{i}"></div>\n</section>'
    )


def render_video_hint(vh):
    if not vh:
        return ''
    title = escape(vh.get('title') or 'Видео по теме')
    dur = f' ({escape(str(vh["duration"]))})' if vh.get('duration') else ''
    parts = []
    if vh.get('url'):
        parts.append(
            f'<p><a class="btn ghost" href="{escape(vh["url"])}" target="_blank" rel="noopener noreferrer">'
            f'Открыть видео ↗</a></p>'
        )
    if vh.get('search_query'):
        q = str(vh['search_query'])
        q_enc = quote(q)
        parts.append(
            f'<p class="russia-video-q">Запрос для поиска: <code>{escape(q)}</code> '
            f'(<a href="https://rutube.ru/search/?query={q_enc}" target="_blank" rel="noopener noreferrer">RuTube</a> · '
            f'<a href="https://www.youtube.com/results?search_query={q_enc}" target="_blank" rel="noopener noreferrer">YouTube</a>)</p>'
        )
    if vh.get('note'):
        parts.append(f'<p class="russia-video-note">{escape(str(vh["note"]))}</p>')
    if not parts:
        parts.append('<p class="russia-video-note">Для просмотра видео нужен интернет; весь разбор доступен офлайн выше.</p>')
    return f'\n<details class="russia-video"><summary>🎬 {title}{dur}</summary><div class="dbody">{"".join(parts)}</div></details>'


def page(title, body, lesson_id='', header=''):
    reader = '<script defer src="../brief-nav.js"></script>' if lesson_id else ''
    return f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title><link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../history.css"><link rel="stylesheet" href="russia.css">
<link rel="icon" href="../icon.svg" type="image/svg+xml"><link rel="manifest" href="../manifest.webmanifest"><meta name="theme-color" content="#0b0e14">
<script src="../theme.js"></script>{reader}<script defer src="russia.js"></script>
<script>
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && location.hostname !== 'appassets.androidplatform.net') {{
  navigator.serviceWorker.register('../sw.js').catch(() => {{}});
}}
</script></head>
<body class="r-app" data-history-id="{lesson_id}">{header}<main class="russia">
{body}
</main></body></html>
'''


def index(chapters):
    links = ''.join(f'<a class="r-ch-pill" href="#chapter-{i}"><span>Глава {roman}</span></a>'
                    for i, roman in enumerate(ROMANS, 1))
    all_lessons = [x for ch in chapters for x in ch['lessons']]
    first_file = filename(all_lessons[0]) if all_lessons else '01.html'
    hdr = topbar('../start.html', 'Все предметы', '7 класс · История', TITLE,
                 '<a class="r-top-ico" href="../settings.html" aria-label="Настройки">⚙️</a>')
    ring = ('<div class="r-ring-wrap" aria-hidden="true">'
            '<svg class="r-ring" viewBox="0 0 88 88">'
            '<circle class="r-ring-bg" cx="44" cy="44" r="37"/>'
            '<circle class="r-ring-fg" id="r-ring" cx="44" cy="44" r="37" stroke-dasharray="232.48" stroke-dashoffset="232.48"/>'
            '</svg><b id="r-done">0</b></div>')
    body = [f'''<section class="r-hero">
<div class="r-hero-top">
{ring}
<div class="r-hero-meta">
<span class="r-kicker">XVI–XVII века · §§ 1–48</span>
<h1>{TITLE}</h1>
<p class="r-hero-sub">Усвоено <strong id="r-done-txt">0</strong> из {len(all_lessons)} уроков</p>
<div class="bar big"><i id="r-bar"></i></div>
</div>
</div>
<p class="lead">Как Россия стала царством, пережила Смуту и изменилась при первых Романовых — нормальным человеческим языком.</p>
<div class="quick"><a class="btn r-cta" id="r-cont" href="{first_file}">Начать →</a><a class="btn ghost" href="map.html">🗺️ Карта</a><a class="btn ghost" href="lenta.html">🗓️ Лента</a></div>
</section>
<div class="russia-ach" id="r-ach" hidden></div>
<nav class="r-ch-nav" aria-label="Главы учебника">{links}</nav>''']
    ach_list = []
    for i, (roman, chapter) in enumerate(zip(ROMANS, chapters), 1):
        cards = '\n'.join(
            f'<a class="card" data-r="russia-{filename(x)[:-5]}" href="{filename(x)}">'
            f'<span class="ci">{escape(x.get("icon") or "📜")}</span>'
            f'<span class="cbody"><span class="cp">§ {escape(x["number"])}</span>'
            f'<span class="ct">{escape(x["title"])}</span>'
            f'<span class="cmeta"><span class="badge">Не начато</span><span class="cpage">с. {escape(x["pages"])}</span></span></span>'
            f'<span class="carr" aria-hidden="true">›</span></a>'
            for x in chapter['lessons']
        )
        for x in chapter['lessons']:
            ach = x.get('achievement')
            if ach and ach.get('id'):
                ach_list.append({
                    'id': ach['id'],
                    'title': ach.get('title', ach['id']),
                    'icon': ach.get('icon', '🏆'),
                    'href': filename(x),
                    'label': label(x),
                })
        body.append(f'''<section id="chapter-{i}" class="r-chapter" data-ch="{i}">
<div class="r-ch-head"><span class="r-ch-num">Глава {roman}</span><span class="history-source-note">С. {escape(chapter['pages'])}</span></div>
<h2>{escape(chapter['title'])}</h2>
<div class="r-ch-sum">{paragraphs(chapter['summary'])}</div>
{check(chapter['check'])}
<div class="grid">
{cards}
</div></section>''')
    body.append('<footer class="about">Подробный пересказ простым языком по учебнику В. Р. Мединского и А. В. Торкунова «История России», 7 класс, с пояснениями терминов и историческими деталями. Указаны печатные страницы.</footer>')
    body.append('<nav class="r-tabbar" aria-label="Разделы"><a class="r-tab on" href="index.html"><span>📚</span>Уроки</a><a class="r-tab" href="map.html"><span>🗺️</span>Карта</a><a class="r-tab" href="lenta.html"><span>🗓️</span>Лента</a><a class="r-tab" href="../start.html"><span>🏠</span>Предметы</a></nav>')
    ach_json = json.dumps(ach_list, ensure_ascii=False).replace('</', '<\\/')
    body.append(f'<script type="application/json" id="russia-index-data">{ach_json}</script>')
    return page(f'{TITLE} · 7 класс', '\n'.join(body), header=hdr)


def render_lesson(chapter_number, lesson, prev, next_):
    title = escape(label(lesson))
    lesson_id = f'russia-{filename(lesson)[:-5]}'
    hdr = topbar(f'index.html#chapter-{chapter_number}', 'К оглавлению',
                 f'Глава {ROMANS[chapter_number - 1]} · § {escape(lesson["number"])}',
                 escape(lesson['title']),
                 f'<a class="r-top-ico" href="map.html?layer={escape(quote(str(lesson["map_layer"])))}" aria-label="Карта">🗺️</a>'
                 if lesson.get('map_layer') else '')
    lead = f'\n<p class="lead">{escape(lesson["lead"])}</p>' if lesson.get('lead') else ''
    section_meta = lesson.get('section_meta') or {}
    parts = '\n'.join(
        render_section(i, sec, section_meta.get(str(i)))
        for i, sec in enumerate(lesson['sections'])
    )
    options = '\n'.join(f'<option value="{i}">{i + 1}. {escape(sec[0])}</option>'
                        for i, sec in enumerate(lesson['sections']))
    back = (f'<a class="r-pg-prev" href="{filename(prev)}"><small>Предыдущий</small><b>← § {escape(prev["number"])}. {escape(prev["title"])}</b></a>' if prev
            else '<a class="r-pg-prev" href="index.html"><small>К списку</small><b>← Оглавление</b></a>')
    forward = (f'<a class="r-pg-next" href="{filename(next_)}"><small>Следующий</small><b>§ {escape(next_["number"])}. {escape(next_["title"])} →</b></a>' if next_
               else '<a class="r-pg-next" href="index.html"><small>Финиш</small><b>Оглавление →</b></a>')
    checks = [check(lesson['check'])]
    for extra in lesson.get('extra_checks') or []:
        checks.append(check(extra))
    checks_html = '\n'.join(checks)
    video_html = render_video_hint(lesson.get('video_hint'))
    cheat_html = cheat_sheet(lesson)
    if cheat_html:
        cheat_html = '\n' + cheat_html
    map_link = (f'<a class="btn ghost" href="map.html?layer={escape(quote(str(lesson["map_layer"])))}">🗺️ На карте</a>'
                if lesson.get('map_layer') else '')
    status_bar = (
        f'<div class="russia-lesson-bar">'
        f'<div class="status" data-r="{lesson_id}">'
        f'<button class="st" id="r-st" type="button">Не начато</button>'
        f'<span class="hint">нажми, чтобы сменить</span></div>'
        f'<div class="russia-lesson-tools">{map_link}<a class="btn ghost" href="lenta.html">🗓️ Лента дат</a></div>'
        f'</div>'
        f'<div class="russia-lesson-ach" id="r-lesson-ach" hidden></div>'
    )
    payload = {'id': lesson_id, 'title': label(lesson)}
    for key in ('achievement', 'section_meta', 'craft', 'quest'):
        if lesson.get(key) is not None:
            payload[key] = lesson[key]
    payload_json = json.dumps(payload, ensure_ascii=False).replace('</', '<\\/')
    return page(f'{label(lesson)} — {TITLE}', f'''<header class="r-lhead">
<div class="r-lhead-top"><span class="r-lhead-ico" aria-hidden="true">{escape(lesson.get("icon") or "📜")}</span>
<span class="r-kicker">§ {escape(lesson["number"])} · с. {escape(lesson["pages"])}</span></div>
<h1>{escape(lesson["title"])}</h1>{lead}
</header>
{status_bar}
<div class="history-nav" id="history-nav" hidden>
<label for="history-select">Пункты учебника</label>
<select id="history-select">
{options}
</select>
<button id="history-all" type="button" aria-pressed="false">Весь пересказ</button><span id="history-counter" aria-live="polite"></span>
</div>
{parts}
<div class="history-controls" id="history-controls" hidden><button id="history-prev" type="button">← Назад</button><span id="history-step"></span><button id="history-next" type="button">Дальше →</button></div>
<div id="russia-craft-slot"></div><div id="russia-quest-slot"></div>{cheat_html}
<section class="r-checks"><h3>Проверь себя</h3>{checks_html}</section>{video_html}
<nav class="pager" aria-label="Соседние параграфы">{back}{forward}</nav>
<script type="application/json" id="russia-lesson-data">{payload_json}</script>''', lesson_id, header=hdr)


def main():
    chapters = [json.loads((ROOT / f'russia_src/{i}.json').read_text(encoding='utf-8')) for i in (1, 2, 3)]
    lessons = [(i, lesson) for i, chapter in enumerate(chapters, 1) for lesson in chapter['lessons']]
    coverage = []
    for _, lesson in lessons:
        bounds = list(map(int, lesson['number'].split('–')))
        coverage.extend(range(bounds[0], bounds[-1] + 1))
    if len(lessons) != 29 or coverage != list(range(1, 49)):
        raise ValueError('Ожидаются 29 уроков по §§ 1–48 в порядке учебника')
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'index.html').write_text(index(chapters), encoding='utf-8')
    for i, (chapter_number, lesson) in enumerate(lessons):
        prev = lessons[i - 1][1] if i else None
        next_ = lessons[i + 1][1] if i + 1 < len(lessons) else None
        (OUT / filename(lesson)).write_text(render_lesson(chapter_number, lesson, prev, next_), encoding='utf-8')
    write_sw()
    print(f'Собрано: {len(chapters)} главы, {len(lessons)} уроков')


if __name__ == '__main__':
    main()
