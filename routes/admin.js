const express = require('express');
const router = express.Router();
const Users = require('../models/users');
const Transaction = require('../models/transaction');
const Notification = require('../models/notification');
const Depositmethods = require('../models/depositmethod');
const Shipment = require('../models/shipment');
const ShipmentUpdates = require('../models/shipmentupdates');
const Quote = require('../models/quote');
const ContactReq = require('../models/contactreq');
const Reviews = require('../models/reviews');
const Address = require('../models/address');
const Billing = require('../models/billing');

const passport = require('passport');
const {packageMail, acctVerifiedMail, depositMail, declinedepositMail} = require("../utils/sendEmail");
const nodemailer = require("nodemailer");
const fs = require("fs");
const ejs = require("ejs");
const multer  = require('multer');
const { storage, cloudinary } = require('../cloudinary');
const upload = multer({ storage });
const bcrypt = require('bcrypt');
const moment = require('moment-timezone');
require('moment-timezone/data/packed/latest.json');
var crypto = require("crypto");

const isAdminLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        return res.redirect('/secureadmin.login')
    }
    next();
}

const isAdmin = async(req, res, next) => {
    const { email, password } = req.body;
    const user = await Users.findOne({email});
    if (!user) {
        req.flash('error', 'Incorrect Username or Password!')
        return res.redirect('/secureadmin.login');
    } else if (user.role !== 'admin') {
        req.flash('error', 'You do not have permission to access this route!')
        return res.redirect('/secureadmin.login')
    } 
    next();
}

const onlyAdmin = async(req, res, next) => {
    const id = req.user.id;
    const user = await Users.findById(id);
    if (user.role !== 'admin') {
        req.flash('error', 'You do not have permission to access this route!')
        return res.redirect('/dashboard')
    } 
    next();
}


router.get('/secureadmin.register', (req, res) => {
    res.render('admin/register');
});

router.post('/secureadmin.register', async(req, res) => {
    try {
        const { email, firstname, lastname, phonenumber, password, confirmpassword } = req.body;
        const admin = new Users({email, firstname, lastname, phonenumber, confirmpassword, role: 'admin'});
        if (confirmpassword == password) {
            // const registeredAdmin = await Users.register(admin, password);

            const hashedpassword = await bcrypt.hash(password, 12);
            admin.password = hashedpassword;
            // const admin = await Users.register(user, password);
            await admin.save();

            req.login(admin, err => {
                if (err) return next(err);
                
                req.flash('success', 'Welcome!!');

                res.redirect('/admin/admin.dashboard');
            })
        } else {
            req.flash('error', 'Password and Confirm Password does not match');
            res.redirect('/secureadmin.register');
        }    
    } catch (e) {
        req.flash('error', e.message);
        res.redirect('/secureadmin.register');
    }
   
});

router.get('/secureadmin.login', async(req, res) => {
    res.render('admin/login');
});

router.post('/secureadmin.login', isAdmin, passport.authenticate('local', {failureFlash: true, failureRedirect: '/secureadmin.login'}), (req, res) => {
    req.flash('success', 'Successfully Logged In!');
    
    res.redirect('/admin/admin.dashboard');
})


router.get('/admin/admin.dashboard', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id
    const admin = await Users.findById(id)
    const admins = await Users.find({role: 'admin'})
    const users = await Users.find({role: 'client'})
    const shipments = await Shipment.find({});
    const billings = await Billing.find({});
    const quotes = await Quote.find({});
    const contactreq = await ContactReq.find({});
    const inTransitShipment = await Shipment.find({shippingstatus: 'In Transit'});
    const pendingShipment = await Shipment.find({shippingstatus: 'Pending'});
    const cancelledShipment = await Shipment.find({shippingstatus: 'Cancelled'});
    const deliveredShipment = await Shipment.find({shippingstatus: 'Delivered'});
    const onHoldShipment = await Shipment.find({shippingstatus: 'On Hold'});

    const recentshipments = await Shipment.find({}).sort({takeoff: -1}).limit(5).sort({date: -1});
    const recentquotes = await Quote.find({status: 'Unattended To'}).limit(5).sort({date: -1});
    
    const verificationrequests = await Users.find({role: 'client' } && {verificationstatus: 'Pending'});

    const pendingquotes = await Quote.find({status: 'Unattended To'}).sort({date: -1});
    const pendingbills = await Billing.find({status: 'Pending'}).sort({date: -1});
    const pendingdeposit = await Transaction.find({status: 'Pending', transactionType:'Bill Payment', paymentstatus: 'Completed'});
    // const recentcontactreq = await ContactReq.find({status: 'Unattended To'}).limit(5);
    res.render("admin/dashboard", {admin, admins, users, verificationrequests, billings, shipments, quotes, contactreq, inTransitShipment, pendingShipment, cancelledShipment, onHoldShipment, deliveredShipment, recentquotes, pendingquotes, pendingdeposit, recentshipments})
})

router.get('/admin/admin.profile', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id;
    const admin = await Users.findById(id);
    res.render('admin/accountprofile', {admin});
});

router.get('/admin/admin.changepassword', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id;
    const admin = await Users.findById(id);
    res.render('admin/changepassword', {admin});
});

router.put('/admin/:id/changepassword', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id;
    const admin = await Users.findById(id)
    const {currentpassword, password, confirmpassword} = req.body;

    const validPassword = await bcrypt.compare(currentpassword, admin.password);
    if(validPassword) {
        if(password === confirmpassword) {
            const hashedpassword = await bcrypt.hash(password, 12);
            await admin.updateOne({password: hashedpassword, confirmpassword: confirmpassword}, { runValidators: true, new: true })

            req.login(admin, function(err) {
                if (err) return next(err);
                req.flash('success', 'Password Changed!');
                res.redirect('/admin/admin.dashboard');
            })
        } else {
            req.flash('error', 'Passwords do not match.')
            res.redirect(`/admin/admin.profile`)
        }
    } else {
        req.flash('error', 'Incorrect Password.')
        res.redirect(`/admin/admin.profile`)
    }
});


router.put('/admin/admin.profile/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id;
    const {email, firstname, lastname, username, phonenumber, country, state, address, gender} = req.body;
    const admin = { ...req.body };
    const saveUser = await Users.findByIdAndUpdate(id, admin, { runValidators: true, new: true })
    req.flash('success', 'Successfully Updated Profile!')
    res.redirect(`/admin/admin.profile`);
});

router.get('/admin/admin.clients', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client'}).sort({_id: -1});;
    res.render('admin/clients', {admin, clients});
});

router.get('/admin/admin.clients/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const client = await Users.findById(req.params.id);
    const clientNotification = await Users.findById(req.params.id).populate({path: 'notifications', options: { sort: { 'notificationdate': -1 } } });
    const clientBillings = await Billing.find({validateUser: client});
    const clientAddresses = await Users.findById(req.params.id).populate('addresses');
    const clientShipments = await Users.findById(req.params.id).populate({path: 'shipments', options: { sort: { 'date': -1 } } });
    const clientTransactions = await Transaction.find({validateUser: client}).sort({'transactiondate': -1});
    const addresses = await Address.find({validateUser: client });
    
    // Sort addresses so that 'Default' appears first
    addresses.sort((a, b) => (a.status === 'Default' ? -1 : 1));

    res.render('admin/clientinfo', {admin, client, clientBillings, clientNotification, clientAddresses, clientShipments, clientTransactions, addresses});
});

router.put('/admin/admin.clients/:id/suspend-acct', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id)
    await user.updateOne({acctstatus: 'Suspended'}, { runValidators: true, new: true });
    req.flash('success', 'Account Suspended.')
    res.redirect(`/admin/admin.clients/${id}`)
});

router.put('/admin/admin.clients/:id/activate-acct', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id)
    await user.updateOne({acctstatus: 'Active'}, { runValidators: true, new: true });
    req.flash('success', 'Account Activated.')
    res.redirect(`/admin/admin.clients/${id}`)
});

router.put('/admin/admin.clients/:id/verify-acct', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id)
    await user.updateOne({verificationstatus: 'Verified', acctstatus: 'Active'}, { runValidators: true, new: true });
    req.flash('success', 'Account Verified.')
    res.redirect(`/admin/admin.clients/${id}`)
});

router.put('/admin/admin.clients/:id/unverify-acct', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id)
    await user.updateOne({verificationstatus: 'Not Verified', acctstatus: 'Not Active'}, { runValidators: true, new: true });
    req.flash('success', 'Account Unverified.')
    res.redirect(`/admin/admin.clients/${id}`)
});

router.put('/admin/admin.change-user-password/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id)
    const {currentpassword, password, confirmpassword} = req.body;

    const validPassword = await bcrypt.compare(currentpassword, user.password);
    if(validPassword) {
        if(password === confirmpassword) {
            const hashedpassword = await bcrypt.hash(password, 12);
            await user.updateOne({password: hashedpassword, confirmpassword: confirmpassword}, { runValidators: true, new: true })
            req.flash('success', 'Password Changed.')
            res.redirect(`/admin/admin.clients/${id}`) 
        } else {
            req.flash('error', 'Passwords do not match.')
            res.redirect(`/admin/admin.clients/${id}`)
        }
    } else {
        req.flash('error', 'Incorrect Password.')
        res.redirect(`/admin/admin.clients/${id}`)
    }
    
});

router.delete('/admin/admin.delete-user/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const id = req.params.id;
    const user = await Users.findById(id);
    const {password} = req.body;

    if (!user) {
        req.flash('error', 'User does not exist!');
        return res.redirect('/admin/admin.clients');
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if(validPassword) {
        await user.deleteOne();
        
        req.flash('success', 'User deleted!')
        res.redirect(`/admin/admin.clients`);
    } else {
        req.flash('error', 'Incorrect Password.')
        res.redirect(`/admin/admin.clients/${user.id}`)
    }
    // await Notification.findByIdAndDelete(nid);
});

router.post('/admin/admin.notifications/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id  = req.params.id;
    const client = await Users.findById(id);
    const {title, message} = req.body;
    const notification = new Notification({title, message, validateUser: client});
    client.notifications.push(notification);
    await notification.save();
    await client.save()
    req.flash('success', 'Notification Sent!')
    res.redirect(`/admin/admin.clients/${client.id}`);
});

router.delete('/admin/client/:id/notifications/:nid/delete', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const { id, nid } = req.params;
    const client = await Users.findById(id);
    await Notification.findByIdAndDelete(nid);

    await Users.findByIdAndUpdate(id, {
      $pull: { notifications: nid },
    });

    req.flash('success', 'Successfully deleted notification!')
    res.redirect(`/admin/admin.clients/${client.id}`);
});

router.post('/admin/admin.clients/findUser', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const {findUser} = req.body
    const client = await Users.findOne({email: findUser});
    if (client) {
        res.redirect(`/admin/admin.clients/${client.id}`)
    } else {
        req.flash('error', 'No user with given email found!')
        res.redirect('/admin/admin.clients')
    }
});

router.get('/admin/admin.verificationrequests', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client' } && {verificationstatus: 'Pending'});
    res.render('admin/verificationrequest', {admin, clients});
});

router.put('/admin/admin.verificationrequests/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id; 
    const user = await Users.findByIdAndUpdate(id, {verificationstatus: 'Verified', acctstatus: 'Active'}, { runValidators: true, new: true });
    const subject = 'USER VERIFICATION';
    await acctVerifiedMail(user.email, subject, user.firstname);
    req.flash('success', 'Successfully Verified Client!')
    res.redirect('/admin/admin.verificationrequests')
});

router.get('/admin/admin.view-request/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const client = await Users.findById(req.params.id);
    res.render('admin/verificationview', {admin, client});
});

router.put('/admin/admin.verificationrequests/:id/decline', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id; 
    const user = await Users.findByIdAndUpdate(id, {verificationstatus: 'Not Verified'}, { runValidators: true, new: true });
    req.flash('success', 'Done!')
    res.redirect('/admin/admin.verificationrequests')
});

router.post('/admin/admin.trackshipment', async(req, res) => {
    const { trackingnumber } = req.body;
    const id = trackingnumber;
    const shipment = await Shipment.findOne({trackingnumber: trackingnumber});
    if (shipment) {
        res.redirect(`/admin/admin.shipment/${shipment.id}`);
    } else {
        req.flash('error', 'No shipment found for given tracking number!');
        res.redirect(`/admin/admin.dashboard`);
    }
});

router.get('/admin/admin.newshipment', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const users = await Users.find({role: 'client'});
    res.render("admin/newshipment", {users, admin})
})

router.get('/api/finduseraddresses/:id', async (req, res) => {
    try {
        const addresses = await Address.find({ validateUser: req.params.id }).sort({ title: 1 }); // Sort by title
        if (!addresses || addresses.length === 0) {
            return res.status(404).json({ message: 'No addresses found for this user.' });
        }
        res.json(addresses);
    } catch (error) {
        console.error('Error fetching user addresses', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/admin/admin.newshipment', isAdminLoggedIn, onlyAdmin, async (req, res) => {
  try {
    const random = crypto.randomBytes(7).toString('hex');

    const {
      usertarget,
      sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber,
      receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber,
      pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber,
      packagetype, packageweight, packagelength, packagewidth, packageheight, shippingtype
    } = req.body;

    const user = await Users.findById(usertarget);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/dashboard');
    }

    // ✅ Create new shipment
    const newshipment = {
      sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber,
      receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber,
      pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber,
      packagetype, packageweight, packagelength, packagewidth, packageheight, shippingtype,
      shippingstatus: 'Pending',
      trackingnumber: random,
      validateUser: user._id
    };

    const shipment = new Shipment(newshipment);
    user.shipments.push(shipment._id);

    // ✅ Create notification (fixed variable names)
    const notificationTitle = "Shipment Processing";
    const notificationMsg = `Your shipment (Tracking No: ${newshipment.trackingnumber}) has been successfully created and is now being processed. You will receive further updates once it is dispatched.`;
    const notification = new Notification({
      title: notificationTitle,
      message: notificationMsg,
      validateUser: user._id
    });

    user.notifications.push(notification);

    await Promise.all([
      shipment.save(),
      notification.save(),
      user.save()
    ]);

    req.flash('success', 'Successfully created a new shipment!');
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);

  } catch (err) {
    console.error(err);
    req.flash('error', 'Something went wrong while creating the shipment.');
    res.redirect('/admin/admin.newshipment');
  }
});


router.get('/admin/admin.shipments', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    // const allshipments = await Shipment.find ({}).sort({date: -1});;
    // const pendingshipments = await Shipment.find ({shippingstatus: 'Pending'}).sort({date: -1});;
    // const shipmentsintransit = await Shipment.find ({shippingstatus: 'In Transit'}).sort({date: -1});;
    // const heldshipments = await Shipment.find ({shippingstatus: 'On Hold'}).sort({date: -1});;
    // const cancelledshipments = await Shipment.find ({shippingstatus: 'Cancelled'}).sort({date: -1});;
    // const deliveredshipments = await Shipment.find ({shippingstatus: 'Delivered'}).sort({date: -1});;

    // Pagination setup
    const perPage = 12;
    const page = parseInt(req.query.page) || 1;

    // Main query
    const totalCount = await Shipment.countDocuments({});
    const allshipments = await Shipment.find({})
        .sort({ date: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage);

    const totalPages = Math.ceil(totalCount / perPage);


    res.render('admin/shipments', {allshipments, currentPage: page, totalPages, admin});
})

router.get('/admin/admin.pending_shipments', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipments = await Shipment.find ({shippingstatus: 'Pending'});
    res.render('admin/pendingshipments', {shipments, admin});
})

router.get('/admin/admin.shipments_in_transit', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipments = await Shipment.find ({shippingstatus: 'In Transit'});
    res.render('admin/transitshipments', { shipments, admin});
})

router.get('/admin/admin.shipments_on_hold', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipments = await Shipment.find ({shippingstatus: 'On Hold'});
    res.render('admin/heldshipments', { shipments, admin});
})

router.get('/admin/admin.cancelled_shipments', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipments = await Shipment.find ({shippingstatus: 'Cancelled'});
    res.render('admin/cancelledshipments', { shipments, admin});
})

router.get('/admin/admin.delivered_shipments', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipments = await Shipment.find ({shippingstatus: 'Delivered'});
    res.render('admin/deliveredshipments', { shipments, admin});
})


router.get('/admin/admin.shipment/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const admin = await Users.findById(req.user.id);
    const shipment = await Shipment.findOne({trackingnumber: req.params.id}).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
    const user = await Users.findById(shipment.validateUser).populate('shipments');
    const allUpdates = await ShipmentUpdates.find({});

    if (shipment) {
        res.render('admin/shipmentshow', {shipment, admin});
    } else {
        req.flash('error', 'No shipment found for given tracking number!');
        res.redirect(`/admin/admin.dashboard`);
    }
});

router.put('/admin/admin.shipment/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const { id } = req.params;
    const shipment = await Shipment.findByIdAndUpdate(id, req.body, { runValidators: true, new: true })
    req.flash('success', 'Successfully Updated Shipment!');
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
});

router.put('/admin/admin.shipment/:id/update', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const { id } = req.params;
    const shipment = await Shipment.findById(id).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
    const user = await Users.findById(shipment.validateUser);

    if (!shipment) {
      req.flash('error', 'Shipment not found.');
      return res.redirect('/admin/admin.shipments');
    }
    
    const {updateDate, status, message, currentLocation} = req.body;
    const newupdate = new ShipmentUpdates({updateDate, status, message, currentLocation, parentShipment: shipment._id});
    shipment.shipmentUpdates.push(newupdate);
    shipment.currentlocation = currentLocation;
    shipment.shippingstatus = status;
    await newupdate.save();
    await shipment.save();

    if (user) {
        const notificationTitle = "Shipment Update";
        const notificationMsg = `
            Your shipment (Tracking No: ${shipment.trackingnumber}) has been updated.
            📅 Date: ${new Date(updateDate).toLocaleDateString()}
            🚚 Status: ${status}
            📍 Current Location: ${currentLocation || 'N/A'}
            
            ${message ? `📝 Note: ${message}` : ''}
            `;

  
        const notification = new Notification({
        title: notificationTitle,
        message: notificationMsg.trim(),
        validateUser: user._id
        });

        await notification.save();
        user.notifications.push(notification._id);
    }

    req.flash('success', 'Update added!');
    // const subject = 'PACKAGE TRACKING UPDATES';
    // await packageMail(shipment.senderemail, subject, shipment);
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
});

router.put('/admin/admin.shipment/:id/edit-update/:updateid', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const { id, updateid } = req.params;
    const shipment = await Shipment.findById(id).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } } });
    const user = await Users.findById(shipment.validateUser);
    const shipmentUpdate = await ShipmentUpdates.findById(updateid);

    if (!shipment) {
      req.flash('error', 'Shipment not found.');
      return res.redirect('/admin/admin.shipments');
    }

    if (!shipmentUpdate) {
      req.flash('error', 'Shipment update not found.');
      return res.redirect('/admin/admin.shipments');
    }
    
    const {updateDate, status, message, currentLocation} = req.body;
    await shipmentUpdate.updateOne({...req.body}, { runValidators: true, new: true })

    req.flash('success', 'Changes saved!');
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
});

router.delete('/admin/admin.shipment/:id/delete-update/:updateid', isAdminLoggedIn, onlyAdmin, async (req, res) => {
  const { id, updateid } = req.params;

  try {
    //Find the shipment
    const shipment = await Shipment.findById(id).populate({path: 'shipmentUpdates', options: { sort: { 'date': -1 } }});

    if (!shipment) {
      req.flash('error', 'Shipment not found.');
      return res.redirect('/admin/admin.shipments');
    }

    //Delete the shipment update
    const shipmentUpdate = await ShipmentUpdates.findByIdAndDelete(updateid);

    if (!shipmentUpdate) {
      req.flash('error', 'Shipment update not found.');
      return res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
    }

    //Pull the deleted update’s ID from the parent shipment’s array
    await Shipment.findByIdAndUpdate(id, {
      $pull: { shipmentUpdates: updateid },
    });

    req.flash('success', 'Shipment update deleted successfully!');
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);

  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to delete shipment update.');
    res.redirect('/admin/admin.shipments');
  }
});



// router.put('/admin/admin.shipment/:id/upload', isAdminLoggedIn, onlyAdmin,  upload.array('shipmentImg'), async (req, res) => {
//     const id = req.params.id;
//     const {shipmentImg } = req.body;
//     const shipment = await Shipment.findByIdAndUpdate(id, {shipmentImg}, { runValidators: true, new: true })
//     shipment.shipmentImg = req.files.map(f => ({url: f.path, filename: f.filename}))
//     await shipment.save();
//     req.flash('success', 'Successfully Uploaded Images!')
//     res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
// });

router.put('/admin/admin.shipment/:id/upload', isAdminLoggedIn, onlyAdmin, upload.array('shipmentImg'), async (req, res) => {

    const { id } = req.params;
    const { deleteImages } = req.body;

    const shipment = await Shipment.findById(id);

    /* DELETE SELECTED IMAGES */
    if (deleteImages) {
      const filesToDelete = Array.isArray(deleteImages)
        ? deleteImages
        : [deleteImages];

      for (let filename of filesToDelete) {
        await cloudinary.uploader.destroy(filename);
      }

      shipment.shipmentImg = shipment.shipmentImg.filter(
        img => !filesToDelete.includes(img.filename)
      );
    }

    /* ADD NEW IMAGES */
    if (req.files?.length) {
      const newImages = req.files.map(f => ({
        url: f.path,
        filename: f.filename
      }));
      shipment.shipmentImg.push(...newImages);
    }

    await shipment.save();

    req.flash('success', 'Shipment images updated successfully!');
    res.redirect(`/admin/admin.shipment/${shipment.trackingnumber}`);
});


router.delete('/admin/admin.shipment/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Delete the shipment
    const shipment = await Shipment.findByIdAndDelete(id);

    if (!shipment) {
      req.flash('error', 'Shipment not found.');
      return res.redirect('/admin/admin.shipments');
    }

    // Remove the shipment reference from the user
    await Users.findByIdAndUpdate(shipment.validateUser, {
      $pull: { shipments: id },
    });

    // Delete all related updates
    await ShipmentUpdates.deleteMany({ parentShipment: shipment._id });

    req.flash('success', 'Successfully deleted shipment and its updates!');
    res.redirect('/admin/admin.shipments');

  } catch (err) {
    console.error('Error deleting shipment:', err);
    req.flash('error', 'Something went wrong while deleting the shipment.');
    res.redirect('back');
  }
});


router.get('/admin/admin.quotes', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const attendedquotes = await Quote.find({status: 'Attended To'}).sort({date: -1});
    const unattendedquotes = await Quote.find({status: 'Unattended To'}).sort({date: -1});
    res.render('admin/quote', { attendedquotes, unattendedquotes, admin });
})

router.get('/admin/admin.view-quote/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const admin = await Users.findById(req.user.id);
    const quote = await Quote.findById(req.params.id);
    res.render('admin/quoteshow', {quote, admin})
});

router.put('/admin/admin.bill-quote/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const {reason, description, amount} = req.body;
    const quote = await Quote.findById(id)
    const user = await Users.findById(quote.userId);
    const bill = new Billing({reason, description, amount, target: 'Quote', targetId: quote.id, status: 'Unpaid', validateUser: user});
    await bill.save();
    await quote.updateOne({status: 'Attended To'}, { runValidators: true, new: true })

    req.flash('success', 'Bill Sent!');
    res.redirect(`/admin/admin.view-quote/${quote.id}`);
});

router.delete('/admin/admin.delete-quote/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const  id  = req.params.id;
    const deletedQuote = await Quote.findByIdAndDelete(id);

    if (!deletedQuote) {
        req.flash('error', 'Quote not found!');
        return res.redirect('/admin/admin.quotes');
    }

    req.flash('success', 'Quote deleted!')
    res.redirect('/admin/admin.quotes')
});

router.get('/admin/admin.bills', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    // const allbills = await Billing.find({}).sort({date: -1});
    // allbills.sort((a, b) => (a.status === 'Pending' ? -1 : 1));
    // const pendingbills = await Billing.find({status: 'Pending'}).sort({date: -1});
    // const paidbills = await Billing.find({status: 'Paid'}).sort({date: -1});
    // const expiredbills = await Billing.find({status: 'Expired'}).sort({date: -1});
    // const unpaidbills = await Billing.find({status: 'Unpaid'}).sort({date: -1});
    
    // Pagination setup
    const perPage = 12;
    const page = parseInt(req.query.page) || 1;
    const totalCount = await Billing.countDocuments({});
    const allbills = await Billing.find({})
        .sort({ date: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage);

    const totalPages = Math.ceil(totalCount / perPage); 
    res.render('admin/billing', {allbills, currentPage: page, totalPages, admin});
})


router.get('/admin/admin.view-bill/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const admin = await Users.findById(req.user.id);
    const bill = await Billing.findById(req.params.id);
    res.render('admin/billingview', {bill, admin})
});

router.put('/admin/admin.edit-bill/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const {reason, description, amount, status} = req.body;
    const bill = await Billing.findByIdAndUpdate(id, {...req.body}, { runValidators: true, new: true });
    req.flash('success', 'Bill Updated!');
    res.redirect(`/admin/admin.view-bill/${bill.id}`);
});

router.delete('/admin/admin.delete-bill/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const  id  = req.params.id;
    const deletedBill = await Billing.findByIdAndDelete(id);

    if (!deletedBill) {
        req.flash('error', 'Bill not found!');
        return res.redirect('/admin/admin.bills');
    }

    req.flash('success', 'Bill deleted!')
    res.redirect('/admin/admin.bills')
});


router.get('/admin/admin.deposit-req', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client' }).populate({path: 'transaction', options: { sort: { 'transactiondate': -1 } } });
    const deposits = await Transaction.find({status: 'Pending', transactionType: 'Bill Payment', paymentstatus: 'Completed'}).sort({'transactiondate': -1});
    res.render('admin/deposit', {admin, clients, deposits});
});

router.get('/admin/admin.view-deposit/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const deposit = await Transaction.findById(req.params.id);
    const depositor = await Users.findById(deposit.validateUser);

    if (deposit.transactionType === 'Bill Payment') {
        const bill = await Billing.findById(deposit.narration);
        res.render('admin/depositview', {admin, deposit, depositor, bill});
    } else {
        res.render('admin/depositview', {admin, deposit, depositor});
    }
   
});

router.put('/admin/shipping-fee/:id/verify/:depositid/:billid', isAdminLoggedIn, onlyAdmin, async (req, res) => {
  try {
    const { id, depositid, billid } = req.params;

    // 🧩 Fetch user, bill, and quote
    const user = await Users.findById(id);
    const bill = await Billing.findById(billid);
    const quote = await Quote.findById(bill.targetId);
    const random = crypto.randomBytes(7).toString('hex');

    if (!user || !bill || !quote) {
      req.flash('error', 'Required data not found');
      return res.redirect(`/admin/admin.view-deposit/${depositid}`)
    }

    // 🚚 Create new shipment
    const {
      sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber,
      receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber,
      pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber,
      packagetype, packageweight, packagelength, packagewidth, packageheight, shippingtype
    } = quote;

    const newshipment = new Shipment({
      sendercountry, sendername, senderaddress, senderzipcode, sendercity, senderstate, senderemail, senderphonenumber,
      receivercountry, receivername, receiveraddress, receiverzipcode, receivercity, receiverstate, receiveremail, receiverphonenumber,
      pickuptype, pickupcountry, pickupname, pickupaddress, pickupzipcode, pickupcity, pickupstate, pickupemail, pickupphonenumber,
      packagetype, packageweight, packagelength, packagewidth, packageheight,
      shippingtype,
      shippingstatus: 'Pending',
      trackingnumber: random,
      validateUser: user._id
    });

    await newshipment.save();
    user.shipments.push(newshipment._id);

    // 🔔 Create notification
    const notificationTitle = "Shipment Processing";
    const notificationMsg = `Your shipment (Tracking No: ${newshipment.trackingnumber}) has been successfully created and is now being processed. You will receive further updates once it is dispatched.`;
    
    const notification = new Notification({
      title: notificationTitle,
      message: notificationMsg,
      validateUser: user._id
    });

    await notification.save();
    user.notifications.push(notification._id);

    // 💳 Update bill and transaction
    await Billing.findByIdAndUpdate(billid, { status: 'Paid' }, { runValidators: true });
    await Transaction.findByIdAndUpdate(depositid, { status: 'Successful' }, { runValidators: true });

    await user.save();

    req.flash('success', 'Payment verified and shipment created successfully.');
    res.redirect(`/admin/admin.shipment/${newshipment.trackingnumber}`);
  } catch (err) {
    console.error(err);
    req.flash('error', 'Something went wrong during shipment verification.');
    res.redirect(`/admin/admin.view-deposit/${depositid}`)
  }
});

// router.put('/admin/admin.deposit-req/:id/verify/:depositid', isAdminLoggedIn, onlyAdmin, async(req, res) => {
//     const { id, depositid } = req.params; 
//     const {depositedamount} = req.body;
//     const approvedamount = parseInt(depositedamount);
//     const deposit = await Transaction.findByIdAndUpdate(depositid, {status: 'Successful'}, { runValidators: true, new: true });
//     const client = await Users.findById(id);
//     const ref = await Users.findOne({username: client.referredby})
//     await client.updateOne({wallet: client.wallet + approvedamount, networth: client.networth + approvedamount, totaldeposits: client.totaldeposits + approvedamount}, { runValidators: true, new: true });
    
//     const newChart1 = new Chart({amount: client.wallet + approvedamount, chartType: 'Account Balance', validateUser: client});
//     await newChart1.save();
//     const newChart2 = new Chart({amount: client.networth + approvedamount, chartType: 'Net Worth', validateUser: client});
//     await newChart2.save();

//     const subject = 'DEPOSIT';
//     await depositMail(client.email, subject, client.firstname, approvedamount);
//     req.flash('success', 'Successfully Verified Deposit!')
//     res.redirect('/admin/admin.deposit-req')
// });

// router.put('/admin/admin.deposit-req/:id/decline/:depositid', isAdminLoggedIn, onlyAdmin, async(req, res) => {
//     const { id, depositid } = req.params; 
//     const client = await Users.findById(id);
//     const deposit = await Transaction.findByIdAndUpdate(depositid, {status: 'Unsuccessful'}, { runValidators: true, new: true });
//     const subject = 'DEPOSIT';
//     await declinedepositMail(client.email, subject, client.firstname, deposit.amount);
//     req.flash('success', 'Deposit Declined!')
//     res.redirect('/admin/admin.deposit-req')
// });


router.get('/admin/admin.depositmethods', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client' });
    const deposits = await Depositmethods.find({});
    res.render('admin/depositmethod', {admin, clients, deposits});
});

router.post('/admin/admin.depositmethods',isAdminLoggedIn, onlyAdmin, upload.array('depositqrcode'), async(req, res) => {
    const id  = req.user.id;
    const admin = await Users.findById(id);
    const depositmethod = new Depositmethods(req.body);
    depositmethod.depositqrcode = req.files.map(f => ({url: f.path, filename: f.filename}));
    await depositmethod.save()
    req.flash('success', 'Successfully added a deposit method.')
    res.redirect('/admin/admin.depositmethods');
});

router.put('/admin/admin.depositmethods/:id', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const {depositmethodname, depositaddress} = req.body;
    const depositmethod = await Depositmethods.findByIdAndUpdate(id, {depositmethodname, depositaddress}, { runValidators: true, new: true });
    await depositmethod.save()
    req.flash('success', 'Successfully updated deposit method.')
    res.redirect('/admin/admin.depositmethods')
});

router.delete('/admin/admin.depositmethods/:id', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const  id  = req.params.id;
    await Depositmethods.findByIdAndDelete(id);
    req.flash('success', 'Successfully deleted deposit method!')
    res.redirect('/admin/admin.depositmethods')
});

router.get('/admin/admin.deposit-history', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client' }).populate({path: 'transaction', options: { sort: { 'transactiondate': -1 } } });
    const deposits = await Transaction.find({
        $or: [
            { transactionType: 'Deposit' },
            { transactionType: 'Bill Payment' }
        ]
    });
    res.render('admin/deposithistory', {admin, clients, deposits});
});



router.get('/admin/admin.reviews', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.user.id;
    const admin = await Users.findById(id);
    const reviews = await Reviews.find();
    
    res.render('admin/reviews', {admin, reviews});
});

router.post('/admin/admin.review', isAdminLoggedIn, onlyAdmin, upload.array('passport'), async(req, res) => {
    const {fullname, review, title, passport} = req.body;
    const newreview = new Reviews({fullname, review, passport});
    newreview.passport =  req.files.map(f => ({url: f.path, filename: f.filename}))
    await newreview.save();
    req.flash('success', 'New Review Added!')
    res.redirect(`/admin/admin.reviews`);
});

router.put('/admin/admin.reviews/:id/edit', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const id = req.params.id;
    const {fullname, review, title} = req.body;
    const updateReview = { ...req.body };
    const reviews = await Reviews.findByIdAndUpdate(id, updateReview, { runValidators: true, new: true })
    req.flash('success', 'Successfully Updated Review.')
    res.redirect(`/admin/admin.reviews`);
});

router.delete('/admin/admin.reviews/:id/delete', isAdminLoggedIn, onlyAdmin, async (req, res) => {
    const  id  = req.params.id;
    await Reviews.findByIdAndDelete(id);
    req.flash('success', 'Successfully deleted reviews.')
    res.redirect('/admin/admin.reviews')
});



//delete bulk accounts
router.get('/admin/admin.deleteusers', isAdminLoggedIn, onlyAdmin, async(req, res) => {
    const admin = await Users.findById(req.user.id);
    const clients = await Users.find({role: 'client'}).sort({firstname: 1});;
    res.render('admin/deleteusers', {admin, clients});
});

const { ObjectId } = require('mongodb');  // Ensure ObjectId is properly imported
router.post('/admin/admin.deleteusers', async (req, res) => {
    const admin = await Users.findById(req.user.id);
    let selectedUsers = req.body.selectedUsers;  // Change 'const' to 'let' here

    try {
        if (!Array.isArray(selectedUsers)) {
            selectedUsers = [selectedUsers]; // Ensure selectedUsers is always an array
        }

        if (selectedUsers.length > 0) {
            // Filter out invalid ObjectIds before attempting deletion
            const userIdsToDelete = selectedUsers
                .filter(id => ObjectId.isValid(id)) // Only include valid ObjectId strings
                .map(id => new ObjectId(id));

            if (userIdsToDelete.length > 0) {
                // Log the userIdsToDelete to debug
                console.log('Attempting to delete users with IDs:', userIdsToDelete);

                // Delete selected users from MongoDB
                const result = await Users.deleteMany({ _id: { $in: userIdsToDelete } });

                if (result.deletedCount > 0) {
                    req.flash('success', 'Users deleted!');
                    return res.redirect('/admin/admin.deleteusers'); // Redirect to user list page after deletion
                } else {
                    req.flash('error', 'No users were deleted. Please check the selected users.');
                    return res.redirect('/admin/admin.deleteusers');
                }
            } else {
                req.flash('error', 'No valid user IDs selected!');
                return res.redirect('/admin/admin.deleteusers'); // Handle invalid IDs
            }
        } else {
            req.flash('error', 'No users selected!');
            return res.redirect('/admin/admin.deleteusers'); // Handle case when no users are selected
        }
    } catch (error) {
        console.error('Error details:', error);  // Log the full error object
        req.flash('error', 'An error occurred while deleting users!');
        return res.redirect('/admin/admin.deleteusers');
    }
});

router.delete('/admin/admin.delete-allinactiveusers', isAdminLoggedIn, onlyAdmin, async (req, res) => { 
    try {

        // Delete all users with role "user" and accountStatus "Not active"
        const result = await Users.deleteMany({ 
            role: 'client', 
            acctstatus: 'Not Active' 
        });

        // const users = await Users.find({ 
        //     role: 'user', 
        //     acctstatus: 'Not Active',
        //     country: 'Zimbabwe' 
        // });
        // console.log (users.length)

        req.flash('success', `${result.deletedCount} inactive users deleted.`);
        res.redirect('/admin/admin.users');
    } catch (error) {
        console.error('Error deleting inactive users:', error);
        req.flash('error', 'An error occurred while deleting inactive users.');
        res.redirect('/admin/admin.users');
    }
});



router.get('/admin.logout', (req, res) => {
    req.logout((err) => {
        if (err) {
            // Handle the error if needed
            return next(err);
        }
        res.redirect('/secureadmin.login');
    });
});



module.exports = router;