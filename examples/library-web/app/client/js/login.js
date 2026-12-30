document.getElementById('login-btn').addEventListener('click', async () => {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  try {
    const data = await request('POST', '/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    showBooks();
  } catch (err) {
    document.getElementById('login-error').textContent = err.message;
  }
});
