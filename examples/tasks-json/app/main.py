from tasks import add_task, finish_task, list_tasks


def menu():
    print('1) مهمة جديدة  2) إنهاء مهمة  3) عرض المهام  0) خروج')
    return input('اختر: ').strip()


def run():
    while True:
        choice = menu()
        if choice == '1':
            title = input('عنوان المهمة: ')
            try:
                task = add_task(title)
                print('أضيفت المهمة رقم', task['id'])
            except ValueError as err:
                print('خطأ:', err)
        elif choice == '2':
            done = finish_task(int(input('رقم المهمة: ')))
            print('تم' if done else 'لا توجد مهمة بهذا الرقم')
        elif choice == '3':
            for task in list_tasks():
                print(task['id'], '[x]' if task['done'] else '[ ]', task['title'])
        elif choice == '0':
            break


if __name__ == '__main__':
    run()
