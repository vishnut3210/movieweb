const express = require('express');
const {
  listCities,
  listTheatres,
  listNearbyTheatres,
} = require('../controllers/theatreController');

const router = express.Router();

router.get('/cities', listCities);
router.get('/nearby', listNearbyTheatres);
router.get('/', listTheatres);

module.exports = router;
