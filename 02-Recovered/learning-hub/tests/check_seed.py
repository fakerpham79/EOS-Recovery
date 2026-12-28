import json
from pathlib import Path

p = Path(__file__).parents[1] / 'public/data/seed.json'
d = json.loads(p.read_text(encoding='utf-8'))

assert d['schemaVersion'] == 1, 'schemaVersion must be 1'

courses = d['courses']
groups = d['groups']
lessons = d['lessons']
exercise_sets = d['exerciseSets']
questions = d['questions']

# Exact verified production counts after v1.2.0 migration
assert len(courses) == 3, f'Expected 3 courses, got {len(courses)}'
assert len(groups) == 27, f'Expected 27 groups, got {len(groups)}'
assert len(lessons) == 30, f'Expected 30 lessons, got {len(lessons)}'
assert len(exercise_sets) == 38, f'Expected 38 exerciseSets, got {len(exercise_sets)}'
assert len(questions) == 273, f'Expected 273 questions, got {len(questions)}'

# Per-course breakdown
assert len([c for c in courses if c['id'] == 'probstats']) == 1
assert len([g for g in groups if g['courseId'] == 'probstats']) == 12  # 11 knowledge groups + mat-handbook
assert len([g for g in groups if g['courseId'] == 'calc2']) == 7
assert len([g for g in groups if g['courseId'] == 'signals']) == 8

assert len([l for l in lessons if l['courseId'] == 'probstats']) == 15  # 14 weeks + mat1052-handbook
assert len([l for l in lessons if l['courseId'] == 'calc2']) == 7
assert len([l for l in lessons if l['courseId'] == 'signals']) == 8

# Solved vs honestly-empty questions
solved = [q for q in questions if (q.get('solution') or '').strip()]
unanswered = [q for q in questions if not (q.get('solution') or '').strip()]
assert len(solved) == 248, f'Expected 248 solved questions, got {len(solved)}'
assert len(unanswered) == 25, f'Expected 25 unanswered XSTK questions, got {len(unanswered)}'
assert all(q['id'].startswith('eos-xstk-') for q in unanswered)

# No orphan opening or closing <details> tags in question prompts
assert all('<details' not in (q.get('prompt') or '').lower() for q in questions)
assert all('</details>' not in (q.get('prompt') or '').lower() for q in questions)

# Boundary checks: handbook not appended to W1; Group 10 not merged into mat-g01
lmap = {l['id']: l for l in lessons}
gmap = {g['id']: g for g in groups}
assert 'Sổ tay Tổng hợp Công thức, Ý nghĩa & Trường hợp Áp dụng' not in lmap['mat1052-week-01']['rawMarkdown']
assert len(lmap['mat1052-handbook']['rawMarkdown']) == 34298
assert '### Nhóm 10' not in (gmap['mat-g01'].get('overviewMarkdown') or '')
assert 'Gradient Descent (MSE)' not in (gmap['mat-g01'].get('overviewMarkdown') or '')

# Full foreign-key & uniqueness checks
course_ids = {c['id'] for c in courses}
group_ids = {g['id'] for g in groups}
lesson_ids = {l['id'] for l in lessons}
question_ids = {q['id'] for q in questions}
set_ids = {e['id'] for e in exercise_sets}

assert len(course_ids) == len(courses)
assert len(group_ids) == len(groups)
assert len(lesson_ids) == len(lessons)
assert len(set_ids) == len(exercise_sets)
assert len(question_ids) == len(questions)

for g in groups:
    assert g['courseId'] in course_ids
    assert all(x in lesson_ids for x in g.get('lessonIds', []))
    assert all(x in set_ids for x in g.get('exerciseSetIds', []))

for l in lessons:
    assert l['courseId'] in course_ids

linked_sets = set()
for g in groups:
    linked_sets.update(g.get('exerciseSetIds', []))
for e in exercise_sets:
    assert e['courseId'] in course_ids
    if e.get('groupId'):
        assert e['groupId'] in group_ids
    assert all(x in question_ids for x in e.get('questionIds', []))
    assert e['id'] in linked_sets, f'Orphaned exerciseSet: {e["id"]}'

for q in questions:
    if q.get('lessonId'):
        assert q['lessonId'] in lesson_ids

print(
    'OK: schema v1; 3 courses; 27 groups (11 XSTK + handbook, 7 GT2, 8 TH&HT); '
    '30 lessons; 38 exerciseSets; 273 questions (248 solved, 25 unanswered XSTK); '
    '0 broken references.'
)
