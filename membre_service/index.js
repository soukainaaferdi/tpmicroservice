const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
let db;

async function connectDB() {
  const client = new MongoClient(MONGO_URL);
  await client.connect();
  db = client.db('bibliotheque_membres');
  console.log('Connecté à MongoDB - bibliotheque_membres');
}

async function getNextId() {
  const last = await db.collection('membres').find().sort({ id: -1 }).limit(1).toArray();
  return last.length === 0 ? 1 : last[0].id + 1;
}


app.get('/membres', async (req, res) => {
  const membres = await db.collection('membres').find().toArray();
  res.json(membres);
});


app.get('/membres/:id', async (req, res) => {
  const membre = await db.collection('membres').findOne({ id: parseInt(req.params.id) });
  if (!membre) return res.status(404).json({ message: 'Membre non trouvé' });
  res.json(membre);
});


app.post('/membres', async (req, res) => {
  const { nom, email } = req.body;


  const existe = await db.collection('membres').findOne({ email });
  if (existe) return res.status(400).json({ message: 'Email déjà utilisé' });

  const id = await getNextId();
  const membre = { id, nom, email, actif: true };
  await db.collection('membres').insertOne(membre);
  res.status(201).json(membre);
});


app.put('/membres/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { nom, email, actif } = req.body;
  const result = await db.collection('membres').findOneAndUpdate(
    { id },
    { $set: { nom, email, actif } },
    { returnDocument: 'after' }
  );
  if (!result) return res.status(404).json({ message: 'Membre non trouvé' });
  res.json(result);
});


app.patch('/membres/:id/statut', async (req, res) => {
  const id = parseInt(req.params.id);
  const { actif } = req.body;
  const result = await db.collection('membres').findOneAndUpdate(
    { id },
    { $set: { actif } },
    { returnDocument: 'after' }
  );
  if (!result) return res.status(404).json({ message: 'Membre non trouvé' });
  res.json(result);
});


app.delete('/membres/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const result = await db.collection('membres').findOneAndDelete({ id });
  if (!result) return res.status(404).json({ message: 'Membre non trouvé' });
  res.json({ message: 'Membre supprimé' });
});

connectDB().then(() => {
  app.listen(3002, () => console.log('membre-service sur port 3002'));
});