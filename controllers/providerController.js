const User = require('../models/User');
const Service = require('../models/Service');
const { uploadToCloudinary } = require('../config/cloudinary');

exports.applyVerification = async (req, res) => {
  try {
    const { category, bio } = req.body;
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a verification document' });
    }

    const uploadResult = await uploadToCloudinary(req.file.buffer, req.file.mimetype);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        providerProfile: {
          category: category || 'Home Services',
          bio: bio || '',
          documentUrl: uploadResult.secure_url,
          verificationStatus: 'pending',
          rejectionReason: ''
        }
      },
      { new: true }
    ).select('-password');

    res.json({ message: 'Documents submitted for admin approval', user });
  } catch (error) {
    res.status(500).json({ message: 'Document upload failed', error: error.message });
  }
};

exports.verifyProvider = async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be verified or rejected' });
    }

    const provider = await User.findById(req.params.id);
    if (!provider || provider.role !== 'provider') {
      return res.status(404).json({ message: 'Provider not found' });
    }

    provider.providerProfile.verificationStatus = status;
    provider.providerProfile.rejectionReason = status === 'rejected' ? rejectionReason || 'Document unclear' : '';
    await provider.save();

    res.json({ message: `Provider status updated to ${status}`, provider });
  } catch (error) {
    res.status(500).json({ message: 'Verification update error', error: error.message });
  }
};

exports.getProviders = async (req, res) => {
  try {
    const providers = await User.find({ role: 'provider' }).select('-password');
    res.json(providers);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching providers', error: error.message });
  }
};

exports.createService = async (req, res) => {
  try {
    if (req.user.providerProfile?.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Only verified providers can publish services' });
    }

    const { title, category, description, price, area } = req.body;
    const service = await Service.create({
      provider: req.user._id,
      title,
      category,
      description,
      price: Number(price),
      area: area || req.user.area
    });

    res.status(201).json(service);
  } catch (error) {
    res.status(500).json({ message: 'Error creating service', error: error.message });
  }
};

exports.getServices = async (req, res) => {
  try {
    const { category, area, search } = req.query;
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (area) filter.area = area;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const services = await Service.find(filter).populate(
      'provider',
      'name area providerProfile.verificationStatus providerProfile.bio'
    );
    res.json(services);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching services', error: error.message });
  }
};
