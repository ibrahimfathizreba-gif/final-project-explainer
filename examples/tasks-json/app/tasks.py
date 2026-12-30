from storage import load, save


def list_tasks():
    return load()


def add_task(title):
    title = title.strip()
    if not title:
        raise ValueError('العنوان فارغ')
    tasks = load()
    task = {'id': next_id(tasks), 'title': title, 'done': False}
    tasks.append(task)
    save(tasks)
    return task


def finish_task(task_id):
    tasks = load()
    for task in tasks:
        if task['id'] == task_id:
            task['done'] = True
            save(tasks)
            return True
    return False


def next_id(tasks):
    return max((task['id'] for task in tasks), default=0) + 1
