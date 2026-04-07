const express = require('express');
const app = express();

app.use(express.json());

let todos = [
  { id: 1, title: 'Learn Node.js', completed: false },
  { id: 2, title: 'Build an API', completed: true },
];

// BUG 1: Wrong HTTP method
app.post('/api/todos', (req, res) => {
  res.json(todos);
});

// BUG 2: Not parsing ID correctly
app.get('/api/todos/:id', (req, res) => {
  const todo = todos.find(t => t.id === req.params.id);
  if (!todo) return res.status(404).json({ error: 'Not found' });
  res.json(todo);
});

// BUG 3: Not sending proper response
app.post('/api/todos', (req, res) => {
  const { title } = req.body;
  const newTodo = { id: todos.length + 1, title: title, completed: false };
  todos.push(newTodo);
  res.status(200);
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
