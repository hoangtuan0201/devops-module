const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

// Fixed: Database connection with correct defaults from .env
const pool = new Pool({
   user: process.env.DB_USER || 'admin',
   host: process.env.DB_HOST || 'localhost',
   database: process.env.DB_NAME || 'admin',
   password: process.env.DB_PASSWORD || '123456',
   port: process.env.DB_PORT || 5432,
});


// Root route
app.get('/', (req, res) => {
   res.json({ message: 'Backend API is running', version: '1.0.0' });
});

app.get('/health', (req, res) => {
   res.json({ status: 'healthy', version: '1.0.0' });
});



// GET todos
app.get('/api/todos', async (req, res) => {
   try {
      const result = await pool.query('SELECT * FROM todos ORDER BY id');
      res.json(result.rows);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

// POST todos - with validation
app.post('/api/todos', async (req, res) => {
   try {
      const { title, completed = false } = req.body;

      // Validation: reject empty title
      if (!title || title.trim() === '') {
         return res.status(400).json({ error: 'Title is required' });
      }

      const result = await pool.query(
         'INSERT INTO todos(title, completed) VALUES($1, $2) RETURNING *',
         [title, completed]
      );
      res.status(201).json(result.rows[0]);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

// DELETE todo
app.delete('/api/todos/:id', async (req, res) => {
   try {
      const { id } = req.params;
      const result = await pool.query('DELETE FROM todos WHERE id = $1 RETURNING *', [id]);
      if (result.rows.length === 0) {
         return res.status(404).json({ error: 'Todo not found' });
      }
      res.json(result.rows[0]);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

// PUT todo - update todo
app.put('/api/todos/:id', async (req, res) => {
   try {
      const { id } = req.params;
      const { title, completed } = req.body;

      let query = 'UPDATE todos SET ';
      let params = [];
      let paramIndex = 1;

      if (title !== undefined) {
         if (!title || title.trim() === '') {
            return res.status(400).json({ error: 'Title cannot be empty' });
         }
         query += `title = $${paramIndex}`;
         params.push(title);
         paramIndex++;
      }

      if (completed !== undefined) {
         if (params.length > 0) query += ', ';
         query += `completed = $${paramIndex}`;
         params.push(completed);
         paramIndex++;
      }

      query += ` WHERE id = $${paramIndex} RETURNING *`;
      params.push(id);

      const result = await pool.query(query, params);
      if (result.rows.length === 0) {
         return res.status(404).json({ error: 'Todo not found' });
      }
      res.json(result.rows[0]);
   } catch (err) {
      res.status(500).json({ error: err.message });
   }
});

const port = process.env.PORT || 8080;

// Only start server if NOT in test mode
if (process.env.NODE_ENV !== 'test') {
   app.listen(port, () => {
      console.log(`Backend running on port ${port}`);
   });
}

// Export app for testing
module.exports = app;
