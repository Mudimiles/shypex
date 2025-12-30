const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const passportLocalMongoose = require('passport-local-mongoose');
const Transaction = require('../models/transaction');
const Notification = require('../models/notification');

const ImageSchema = new Schema({
    url: String,
    filename: String
});

ImageSchema.virtual('thumbnail').get(function () {
    return this.url.replace('/upload', '/upload/w_100');
});


const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true
    },
    username: {
        type: String,
        required: false,
        unique: false,
    },
    password: String,
    firstname: String, 
    lastname: String,
    confirmpassword: String,
    phonenumber: Number,
    gender: String,
    // country: String,
    // state: String,
    // city: String,
    // address: String,
    // zipcode: String,
    age: Number,
    dob: String,
    uid: {
        type: Number,
    },
    basecurrency: {
        type: String,
        required: false,
    },
    basecurrencysymbol: {
        type: String,
        required: false,
    },
    wallet: {
        type: Number,
        default: 0
    },
    totaldeposits: {
        type: Number,
        default: 0
    },
    totalwithdrawals: {
        type: Number,
        default: 0
    },
    role: {
        type: String,
        required: true,
        default: 'client',
        enum: ['client', 'admin']
    },
    verificationstatus: {
        type: String,
        required: true,
        default: 'Not Verified',
        enum: ['Not Verified', 'Pending', 'Verified']
    },
    acctstatus: {
        type: String,
        required: true,
        default: 'Not Active',
        enum: ['Not Active', 'Active', 'Suspended']
    },
    // allowWithdrawal: {
    //     type: String,
    //     required: true,
    //     default: 'No',
    //     enum: ['No', 'Yes']
    // },
    verificationdocument: [ImageSchema],
    passport: [ImageSchema],
    profilepicture: [ImageSchema],
    documenttype: String,
    transaction: [ 
        {
            type: Schema.Types.ObjectId,
            ref: 'Transaction'
        }
    ],
    billings: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Billing'
        }
    ],
    addresses: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Address'
        }
    ],
    shipments: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Shipment'
        }
    ],
    notifications: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Notification'
        }
    ],
    referrals: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Referral'
        }
    ],
    referredby: String,
    referralincomes: {
        type: Number,
        required: true,
        default: 0
    },
    accountchargesStatus: {
        type: String,
        required: true,
        default: 'Unpaid',
        enum: ['Paid', 'Pending', 'Unpaid']
    },
    accountcharges: Number,
    accountType: {
        type: String,
        required: true,
        default: 'Basic',
    },
    upgradefeeStatus: {
        type: String,
        required: true,
        default: 'Unpaid',
        enum: ['Paid', 'Pending', 'Unpaid']
    },
    upgradefee: Number,
    accessCode: String,
})

userSchema.plugin(passportLocalMongoose);

// userSchema.post('findOneAndDelete', async function(doc) {
//     if(doc){
//         await Review.deleteMany({
//             _id: {
//                 $in: doc.reviews
//             }
//         })
//     }
// })

module.exports = mongoose.model('Users', userSchema);