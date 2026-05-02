import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const challenges = [
  {
    title: "Fix Broken Backend",
    slug: "fix-broken-backend",
    description: `You've inherited a Node.js Express API that has several bugs preventing it from working correctly.

**Your Task:**
- The server has 3 API endpoints that are broken
- Fix the bugs in the code so all endpoints return correct responses
- Use the LLM assistant to help you debug and understand the issues

**Files:** server.js contains the Express app with broken routes.
**Run:** \`node server.js\` to start the server, then test with \`curl\`.`,
    starterCode: `const express = require('express');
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
`,
    language: "javascript",
    difficulty: "easy",
    category: "backend",
    benchmarkConfig: {
      entryFile: "server.js",
      installCommand: "npm install --silent",
      testCommand: "node benchmark.js",
      timeLimitMs: 120000,
      qualityWeight: 0.6,
      speedWeight: 0.2,
      efficiencyWeight: 0.2,
    },
  },
  {
    title: "Add Feature to App",
    slug: "add-feature-to-app",
    description: `You have a basic Express app with a user list. Your task is to add new functionality.

**Your Task:**
- Add a search endpoint: GET /api/users/search?q=<query>
- Add a PATCH endpoint to update user email
- Add input validation (email format, non-empty name)
- Use the LLM to help you write clean, production-quality code

**Files:** app.js contains the starter application.
**Run:** \`node app.js\` to start, test with curl or the terminal.`,
    starterCode: `const express = require('express');
const app = express();

app.use(express.json());

let users = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com' },
  { id: 2, name: 'Bob Smith', email: 'bob@example.com' },
  { id: 3, name: 'Charlie Brown', email: 'charlie@example.com' },
];

app.get('/api/users', (req, res) => {
  res.json(users);
});

app.get('/api/users/:id', (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

app.post('/api/users', (req, res) => {
  const { name, email } = req.body;
  const newUser = { id: users.length + 1, name, email };
  users.push(newUser);
  res.status(201).json(newUser);
});

// TODO: Add search endpoint
// TODO: Add PATCH endpoint for updating email
// TODO: Add input validation

app.listen(3000, () => {
  console.log('App running on port 3000');
});
`,
    language: "javascript",
    difficulty: "medium",
    category: "backend",
    benchmarkConfig: {
      entryFile: "app.js",
      installCommand: "npm install --silent",
      testCommand: "node benchmark.js",
      timeLimitMs: 120000,
      qualityWeight: 0.6,
      speedWeight: 0.2,
      efficiencyWeight: 0.2,
    },
  },
  {
    title: "Data Processing Task",
    slug: "data-processing-task",
    description: `You have a Python script that needs to process and analyze a dataset.

**Your Task:**
- Complete the data processing functions
- Implement filtering, aggregation, and summary statistics
- Write results to an output file
- Use the LLM to help you with Python data manipulation

**Files:** process.py contains the starter script with sample data.
**Run:** \`python process.py\` to execute.`,
    starterCode: `import json
from datetime import datetime

# Sample sales data
sales_data = [
    {"id": 1, "product": "Laptop", "category": "Electronics", "price": 999.99, "quantity": 2, "date": "2024-01-15"},
    {"id": 2, "product": "Mouse", "category": "Electronics", "price": 29.99, "quantity": 10, "date": "2024-01-16"},
    {"id": 3, "product": "Desk Chair", "category": "Furniture", "price": 249.99, "quantity": 3, "date": "2024-01-17"},
    {"id": 4, "product": "Keyboard", "category": "Electronics", "price": 79.99, "quantity": 5, "date": "2024-02-01"},
    {"id": 5, "product": "Monitor", "category": "Electronics", "price": 399.99, "quantity": 2, "date": "2024-02-10"},
    {"id": 6, "product": "Bookshelf", "category": "Furniture", "price": 149.99, "quantity": 1, "date": "2024-02-15"},
    {"id": 7, "product": "Webcam", "category": "Electronics", "price": 69.99, "quantity": 8, "date": "2024-03-01"},
    {"id": 8, "product": "Standing Desk", "category": "Furniture", "price": 599.99, "quantity": 1, "date": "2024-03-05"},
]

def filter_by_category(data, category):
    """Filter sales data by category"""
    # TODO: Implement
    pass

def calculate_total_revenue(data):
    """Calculate total revenue (price * quantity) for all items"""
    # TODO: Implement
    pass

def get_category_summary(data):
    """Return a dict with category as key and total revenue as value"""
    # TODO: Implement
    pass

def get_top_products(data, n=3):
    """Return top N products by revenue"""
    # TODO: Implement
    pass

def get_monthly_breakdown(data):
    """Return revenue breakdown by month (YYYY-MM format)"""
    # TODO: Implement
    pass

def main():
    print("=== Sales Data Analysis ===\\n")

    electronics = filter_by_category(sales_data, "Electronics")
    print(f"Electronics items: {len(electronics) if electronics else 0}")

    total = calculate_total_revenue(sales_data)
    print(f"Total Revenue: \${total if total else 0:.2f}")

    summary = get_category_summary(sales_data)
    print(f"\\nCategory Summary:")
    if summary:
        for cat, rev in summary.items():
            print(f"  {cat}: \${rev:.2f}")

    top = get_top_products(sales_data)
    print(f"\\nTop 3 Products by Revenue:")
    if top:
        for p in top:
            print(f"  {p['product']}: \${p['revenue']:.2f}")

    monthly = get_monthly_breakdown(sales_data)
    print(f"\\nMonthly Breakdown:")
    if monthly:
        for month, rev in sorted(monthly.items()):
            print(f"  {month}: \${rev:.2f}")

    # Write results to file
    results = {
        "total_revenue": total,
        "category_summary": summary,
        "top_products": top,
        "monthly_breakdown": monthly,
    }
    with open("results.json", "w") as f:
        json.dump(results, f, indent=2, default=str)
    print("\\nResults written to results.json")

if __name__ == "__main__":
    main()
`,
    language: "python",
    difficulty: "medium",
    category: "data",
    benchmarkConfig: {
      entryFile: "process.py",
      testCommand: "python benchmark.py",
      timeLimitMs: 120000,
      qualityWeight: 0.6,
      speedWeight: 0.2,
      efficiencyWeight: 0.2,
    },
  },
];

async function main() {
  console.log("Seeding database...");

  for (const challenge of challenges) {
    await prisma.challenge.upsert({
      where: { slug: challenge.slug },
      update: challenge,
      create: challenge,
    });
  }

  console.log(`Seeded ${challenges.length} challenges`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
