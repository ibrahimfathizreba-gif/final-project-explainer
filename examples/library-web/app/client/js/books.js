async function showBooks() {
  document.getElementById('login-screen').hidden = true;
  document.getElementById('books-screen').hidden = false;
  const books = await request('GET', '/books');
  document.getElementById('book-list').innerHTML = books
    .map(b => '<li>' + b.title + ' (' + b.copies + ')</li>')
    .join('');
}

document.getElementById('ask-btn').addEventListener('click', async () => {
  const question = document.getElementById('question').value;
  const data = await request('POST', '/books/ask', { question });
  document.getElementById('answer').textContent = data.answer;
});
