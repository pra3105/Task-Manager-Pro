const express = require('express');
const Task    = require('../models/Task');
const protect = require('../middleware/auth');
const router  = express.Router();

// All routes protected
router.use(protect);

// GET all tasks for logged in user
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST create task
router.post('/', async (req, res) => {
  try {
    const task = await Task.create({
      user:        req.user._id,
      title:       req.body.title,
      description: req.body.description || '',
      priority:    req.body.priority    || 'medium',
      dueDate:     req.body.dueDate     || null
    });
    res.status(201).json(task);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PATCH update task
router.patch('/:id', async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: 'Task not found' });

    const fields = ['title', 'description', 'priority', 'dueDate'];
    fields.forEach(f => { if (req.body[f] !== undefined) task[f] = req.body[f]; });

    if (req.body.status !== undefined) {
      task.status = req.body.status;
      task.completedAt = req.body.status === 'completed' ? new Date() : null;
    }

    const updated = await task.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE task
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;