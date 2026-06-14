const express = require('express');
const { MongoClient } = require('mongodb');
const axios = require('axios');

const app = express();
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const LIVRE_SERVICE = process.env.LIVRE_SERVICE || 'http://localhost:3001';
const MEMBRE_SERVICE = process.env.MEMBRE_SERVICE || 'http://localhost:3002';
let db;

async function connectDB() {
  const client = new MongoClient(MONGO_URL);
  await client.connect();
  db = client.db('bibliotheque_emprunts');
  console.log('Connecté à MongoDB - bibliotheque_emprunts');
}

async function getNextId() {
  const last = await db.collection('emprunts').find().sort({ id: -1 }).limit(1).toArray();
  return last.length === 0 ? 1 : last[0].id + 1;
}

app.get('/emprunts', async (req, res) => {
  const emprunts = await db.collection('emprunts').find().toArray();
  res.json(emprunts);
});

app.get('/emprunts/en-cours', async (req, res) => {
  const emprunts = await db.collection('emprunts').find({ retourne: false }).toArray();
  res.json(emprunts);
});


app.get('/emprunts/membre/:idMembre', async (req, res) => {
  const emprunts = await db.collection('emprunts').find({ 
    idMembre: parseInt(req.params.idMembre) 
  }).toArray();
  res.json(emprunts);
});


app.post('/emprunts', async (req, res) => {
  const { idMembre, idLivre } = req.body;

 
  let membre;
  try {
    const rep = await axios.get(`${MEMBRE_SERVICE}/membres/${idMembre}`);
    membre = rep.data;
  } catch (e) {
    return res.status(404).json({ message: 'Membre non trouvé' });
  }
  if (!membre.actif) {
    return res.status(400).json({ message: 'Membre inactif' });
  }


  let livre;
  try {
    const rep = await axios.get(`${LIVRE_SERVICE}/livres/${idLivre}`);
    livre = rep.data;
  } catch (e) {
    return res.status(404).json({ message: 'Livre non trouvé' });
  }
  if (!livre.disponible) {
    return res.status(400).json({ message: 'Livre non disponible' });
  }


  const id = await getNextId();
  const emprunt = {
    id,
    idMembre,
    idLivre,
    nomMembre: membre.nom,
    titreLivre: livre.titre,
    dateEmprunt: new Date().toISOString(),
    dateRetour: null,
    retourne: false
  };
  await db.collection('emprunts').insertOne(emprunt);


  await axios.patch(`${LIVRE_SERVICE}/livres/${idLivre}/disponibilite`, { disponible: false });


  res.status(201).json(emprunt);
});


app.patch('/emprunts/:id/retour', async (req, res) => {
  const id = parseInt(req.params.id);

 
  const emprunt = await db.collection('emprunts').findOne({ id });
  if (!emprunt) return res.status(404).json({ message: 'Emprunt non trouvé' });

  if (emprunt.retourne) {
    return res.status(400).json({ message: 'Livre déjà retourné' });
  }


  const result = await db.collection('emprunts').findOneAndUpdate(
    { id },
    { $set: { retourne: true, dateRetour: new Date().toISOString() } },
    { returnDocument: 'after' }
  );

 
  await axios.patch(`${LIVRE_SERVICE}/livres/${emprunt.idLivre}/disponibilite`, { disponible: true });

  res.json(result);
});


app.delete('/emprunts/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const result = await db.collection('emprunts').findOneAndDelete({ id });
  if (!result) return res.status(404).json({ message: 'Emprunt non trouvé' });
  res.json({ message: 'Emprunt supprimé' });
});

connectDB().then(() => {
  app.listen(3003, () => console.log('emprunt-service sur port 3003'));
});