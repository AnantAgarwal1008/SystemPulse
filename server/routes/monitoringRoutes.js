const router = require('express').Router();
const controller = require('../controllers/monitoringController');
const validateObjectId = require('../middleware/validateObjectId');

router.get('/overview', controller.overview);
router.get('/:serviceId/history', validateObjectId, controller.history);
router.post('/:serviceId/check', validateObjectId, controller.manualCheck);

module.exports = router;
