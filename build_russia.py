"""Собирает краткие пересказы истории России и обновляет общий офлайн-кеш."""
import json
from html import escape
from pathlib import Path
from urllib.parse import quote

from build_rus import write_sw

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'site/russia'
TITLE = 'История России'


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
        f'<h2 tabindex="-1">{i + 1}. {escape(heading)}</h2>{tldr_html}\n'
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


def page(title, body, lesson_id=''):
    reader = '<script defer src="../brief-nav.js"></script>' if lesson_id else ''
    return f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title><link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../history.css"><link rel="stylesheet" href="russia.css">
<link rel="icon" href="../icon.svg" type="image/svg+xml"><link rel="manifest" href="../manifest.webmanifest">
<script src="../theme.js"></script>{reader}<script defer src="russia.js"></script>
<script>
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && location.hostname !== 'appassets.androidplatform.net') {{
  navigator.serviceWorker.register('../sw.js').catch(() => {{}});
}}
</script></head>
<body data-history-id="{lesson_id}"><main class="russia">
{body}
</main></body></html>
'''


def index(chapters):
    links = ''.join(f'<a class="btn ghost" href="#chapter-{i}">Глава {roman}</a>'
                    for i, roman in enumerate(('I', 'II', 'III'), 1))
    all_lessons = [x for ch in chapters for x in ch['lessons']]
    first_file = filename(all_lessons[0]) if all_lessons else '01.html'
    body = [f'''<nav class="russia-links" aria-label="Другие разделы"><a href="../start.html">Все предметы</a> · <a href="../index.html">История Нового времени</a> · <a href="../rus/index.html">Русский язык</a> · <a href="map.html">🗺️ Карта эпохи</a> · <a href="lenta.html">🗓️ Лента времени</a> · <a href="../settings.html">⚙️ Настройки</a></nav>
<h1>{TITLE} · 7 класс</h1>
<p class="lead">Как Россия стала царством, пережила Смуту и изменилась при первых Романовых — нормальным человеческим языком.</p>
<p>Выбери параграф. Читай по пунктам или целиком, заглядывай в шпаргалку с датами и терминами, а в конце проверь себя вопросами.</p>
<div class="hero"><div><b id="r-done">0</b><span>усвоено из {len(all_lessons)}</span></div><div class="bar big"><i id="r-bar"></i></div></div>
<div class="quick"><a class="btn" id="r-cont" href="{first_file}">Начать →</a><a class="btn ghost" href="map.html">🗺️ Карта эпохи</a><a class="btn ghost" href="lenta.html">🗓️ Лента времени</a></div>
<div class="russia-ach" id="r-ach" hidden></div>
<nav class="russia-links" aria-label="Главы учебника">{links}</nav>''']
    ach_list = []
    for i, (roman, chapter) in enumerate(zip(('I', 'II', 'III'), chapters), 1):
        cards = '\n'.join(
            f'<a class="card" data-r="russia-{filename(x)[:-5]}" href="{filename(x)}">'
            f'<span class="ci">{escape(x.get("icon") or "📜")}</span>'
            f'<span class="ct">{escape(label(x))}</span>'
            f'<span class="badge">Не начато</span></a>'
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
        body.append(f'''<section id="chapter-{i}">
<h2>{roman}. {escape(chapter['title'])}</h2>
<span class="history-source-note">С. {escape(chapter['pages'])} учебника</span>
{paragraphs(chapter['summary'])}
{check(chapter['check'])}
<div class="grid">
{cards}
</div></section>''')
    body.append('<footer class="about">Подробный пересказ простым языком по учебнику В. Р. Мединского и А. В. Торкунова «История России», 7 класс, с пояснениями терминов и историческими деталями. Указаны печатные страницы.</footer>')
    ach_json = json.dumps(ach_list, ensure_ascii=False).replace('</', '<\\/')
    body.append(f'<script type="application/json" id="russia-index-data">{ach_json}</script>')
    return page(f'{TITLE} · 7 класс', '\n'.join(body))


def render_lesson(chapter_number, lesson, prev, next_):
    title = escape(label(lesson))
    lesson_id = f'russia-{filename(lesson)[:-5]}'
    lead = f'\n<p class="lead">{escape(lesson["lead"])}</p>' if lesson.get('lead') else ''
    section_meta = lesson.get('section_meta') or {}
    parts = '\n'.join(
        render_section(i, sec, section_meta.get(str(i)))
        for i, sec in enumerate(lesson['sections'])
    )
    options = '\n'.join(f'<option value="{i}">{i + 1}. {escape(sec[0])}</option>'
                        for i, sec in enumerate(lesson['sections']))
    back = (f'<a href="{filename(prev)}">← § {escape(prev["number"])}</a>' if prev
            else '<a href="index.html">← Оглавление</a>')
    forward = (f'<a href="{filename(next_)}">§ {escape(next_["number"])} →</a>' if next_
               else '<a href="index.html">Оглавление →</a>')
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
        f'<div class="status" data-r="{lesson_id}"><span>Статус:</span>'
        f'<button class="st" id="r-st" type="button">Не начато</button>'
        f'<span class="hint">нажмите, чтобы сменить</span></div>'
        f'<div class="russia-lesson-tools">{map_link}<a class="btn ghost" href="lenta.html">🗓️ Лента дат</a></div>'
        f'</div>'
        f'<div class="russia-lesson-ach" id="r-lesson-ach" hidden></div>'
    )
    payload = {'id': lesson_id, 'title': label(lesson)}
    for key in ('achievement', 'section_meta', 'craft', 'quest'):
        if lesson.get(key) is not None:
            payload[key] = lesson[key]
    payload_json = json.dumps(payload, ensure_ascii=False).replace('</', '<\\/')
    return page(f'{label(lesson)} — {TITLE}', f'''<nav class="russia-links" aria-label="Расположение в курсе"><a href="index.html">{TITLE}</a> · <a href="index.html#chapter-{chapter_number}">К главе</a></nav>
<h1>{title}</h1>
<p class="history-source-note">Учебник Мединского и Торкунова, с. {escape(lesson['pages'])}</p>{lead}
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
{checks_html}{video_html}
<nav class="pager" aria-label="Соседние параграфы">{back}{forward}</nav>
<script type="application/json" id="russia-lesson-data">{payload_json}</script>''', lesson_id)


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
