const BASE_URL = 'http://localhost:3000/api';

async function request(method, path, body) {
  const token = localStorage.getItem('token');
  const res = await fetch(BASE_URL + path, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token ? 'Bearer ' + token : ''
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}
