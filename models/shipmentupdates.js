const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const shipmentUpdateSchema = new Schema({
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    updateDate: {
        type: Date
    },
    status: {
        type: String,
        required: true,
        enum: ['Pending', 'In Transit', 'Delivered', 'Cancelled', 'On Hold']
    },
    currentLocation: String,
    message: String,
    parentShipment: {type: Schema.Types.ObjectId, ref: 'Shipment'},
})


module.exports = mongoose.model('ShipmentUpdates', shipmentUpdateSchema);