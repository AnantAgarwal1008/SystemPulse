const router = require('express').Router();
const controller = require('../controllers/runbookController');
const validateObjectId = require('../middleware/validateObjectId');

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:id', validateObjectId, controller.get);
router.put('/:id', validateObjectId, controller.update);
router.delete('/:id', validateObjectId, controller.remove);

module.exports = router;
