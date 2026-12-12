const router = require('express').Router();
const controller = require('../controllers/incidentController');
const validateObjectId = require('../middleware/validateObjectId');

router.get('/', controller.list);
router.get('/:id', validateObjectId, controller.get);

module.exports = router;
