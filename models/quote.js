const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const quoteSchema = new mongoose.Schema({
    contactname: String,
    contactemail: String,
    
    sendercountry: String,
    sendername: String,
    senderaddress: String,
    senderzipcode: Number,
    sendercity: String,
    senderstate: String,
    senderemail: String,
    senderphonenumber: Number,

    receivercountry: String,
    receivername: String,
    receiveraddress: String,
    receiverzipcode: Number,
    receivercity: String,
    receiverstate: String,
    receiveremail: String,
    receiverphonenumber: Number,

    pickuptype: String,
    pickupcountry: String,
    pickupname: String,
    pickupaddress: String,
    pickupzipcode: Number,
    pickupcity: String,
    pickupstate: String,
    pickupemail: String,
    pickupphonenumber: Number,
    
    packagetype: String,
    packageweight: Number,
    packagelength: Number,
    packagewidth: Number,
    packageheight: Number,
    shippingtype: String,

    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    status: {
        type: String,
        required: true,
        default: 'Unattended To',
        enum: ['Unattended To', 'Attended To']
    },
    
    username: String,
    userId: String,
    validateUser: {type: Schema.Types.ObjectId, ref: 'Users'},
})




module.exports = mongoose.model('Quote', quoteSchema);