import json
import os

FILE = 'tasks.json'


def load():
    if not os.path.exists(FILE):
        return []
    with open(FILE, encoding='utf-8') as f:
        return json.load(f)


def save(tasks):
    with open(FILE, 'w', encoding='utf-8') as f:
        json.dump(tasks, f, ensure_ascii=False, indent=2)
