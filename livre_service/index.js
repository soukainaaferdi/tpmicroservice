const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
let db;

async function connectDB() {
  const client = new MongoClient(MONGO_URL);
  await client.connect();
  db = client.db('bibliotheque_livres');
  console.log('Connecté à MongoDB - bibliotheque_livres');
}

async function getNextId() {
  const last = await db.collection('livres').find().sort({ id: -1 }).limit(1).toArray();
  return last.length === 0 ? 1 : last[0].id + 1;
}


app.get('/livres', async (req, res) => {
  const livres = await db.collection('livres').find().toArray();
  res.json(livres);
});


app.get('/livres/disponibles', async (req, res) => {
  const livres = await db.collection('livres').find({ disponible: true }).toArray();
  res.json(livres);
});


app.get('/livres/:id', async (req, res) => {
  const livre = await db.collection('livres').findOne({ id: parseInt(req.params.id) });
  if (!livre) return res.status(404).json({ message: 'Livre non trouvé' });
  res.json(livre);
});


app.post('/livres', async (req, res) => {
  const { titre, auteur, isbn } = req.body;
  const id = await getNextId();
  const livre = { id, titre, auteur, isbn, disponible: true };
  await db.collection('livres').insertOne(livre);
  res.status(201).json(livre);
});


app.put('/livres/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { titre, auteur, isbn, disponible } = req.body;
  const result = await db.collection('livres').findOneAndUpdate(
    { id },
    { $set: { titre, auteur, isbn, disponible } },
    { returnDocument: 'after' }
  );
  if (!result) return res.status(404).json({ message: 'Livre non trouvé' });
  res.json(result);
});


app.patch('/livres/:id/disponibilite', async (req, res) => {
  const id = parseInt(req.params.id);
  const { disponible } = req.body;
  const result = await db.collection('livres').findOneAndUpdate(
    { id },
    { $set: { disponible } },
    { returnDocument: 'after' }
  );
  if (!result) return res.status(404).json({ message: 'Livre non trouvé' });
  res.json(result);
});

app.delete('/livres/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const result = await db.collection('livres').findOneAndDelete({ id });
  if (!result) return res.status(404).json({ message: 'Livre non trouvé' });
  res.json({ message: 'Livre supprimé' });
});

connectDB().then(() => {
  app.listen(3001, () => console.log('livre-service sur port 3001'));
});