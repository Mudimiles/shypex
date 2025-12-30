const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ImageSchema = new Schema({
    url: String,
    filename: String
});

ImageSchema.virtual('thumbnail').get(function () {
    return this.url.replace('/upload', '/upload/w_100');
});

const shipmentSchema = new mongoose.Schema({
    shipmentImg: [ImageSchema],
    trackingnumber:  { type: String, required: true, unique: true },
    date: {
        type: Date,
        required: true,
        default: Date.now
    },

    sendercountry: String,
    sendername: String,
    senderaddress: String,
    senderzipcode: String,
    sendercity: String,
    senderstate: String,
    senderemail: String,
    senderphonenumber: Number,

    receivercountry: String,
    receivername: String,
    receiveraddress: String,
    receiverzipcode: String,
    receivercity: String,
    receiverstate: String,
    receiveremail: String,
    receiverphonenumber: Number,

    pickuptype: {
        type: String,
        required: true,
        enum: ['Pickup', 'Drop-Off']
    },
    pickupcountry: String,
    pickupname: String,
    pickupaddress: String,
    pickupzipcode: String,
    pickupcity: String,
    pickupstate: String,
    pickupemail: String,
    pickupphonenumber: Number,

    packagetype: String,
    packageweight: String,
    packagelength: String,
    packagewidth: String,
    packageheight: String,
    packagedescription: String,

    shippingfeestatus: {
        type: String,
        required: true,
        default: 'Not Paid',
        enum: ['Not Paid', 'Paid']
    },
    packageinsurancestatus: {
        type: String,
        required: true,
        default: 'Not Insured',
        enum: ['Not Insured', 'Insured']
    },
    packageinsurancefeestatus: {
        type: String,
        required: true,
        default: 'Not Paid',
        enum: ['Not Paid', 'Paid']
    },
    chfstatus: {
        type: String,
        required: true,
        default: 'Not Paid',
        enum: ['Not Paid', 'Paid']
    },

    shippingtype: String,
    shippingstatus: {
        type: String,
        required: true,
        default: 'Pending',
        enum: ['Pending', 'In Transit', 'Delivered', 'Cancelled', 'On Hold']
    },
    shippingstat: {
        type: Number,
        required: true,
        default: 0,
    },
    currentlocation: String,
    
    // takeoff: {
    //     type: Date
    // },
    estimateddelivery: {
        type: Date
    },

    validateUser: {type: Schema.Types.ObjectId, ref: 'Users'},
    shipmentUpdates: [
        {
            type: Schema.Types.ObjectId,
            ref: 'ShipmentUpdates'
        }
    ],
})




module.exports = mongoose.model('Shipment', shipmentSchema);