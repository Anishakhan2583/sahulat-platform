const jwt = require('jsonwebtoken');
const User = require('../models/User');

// 1. Verify JWT Token
const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, token missing' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({ message: 'User not found' });
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

// 2. Role-Based Access Control (RBAC)
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied: Role '${req.user.role}' is not permitted`
      });
    }
    next();
  };
};

// 3. Resource Ownership Verification
const checkOwnership = (Model, ownerFields = ['customer', 'provider']) => {
  return async (req, res, next) => {
    try {
      const resource = await Model.findById(req.params.id);
      if (!resource) {
        return res.status(404).json({ message: 'Resource not found' });
      }

      if (req.user.role === 'admin') {
        req.resource = resource;
        return next();
      }

      const isOwner = ownerFields.some(
        (field) => resource[field] && resource[field].toString() === req.user._id.toString()
      );

      if (!isOwner) {
        return res.status(403).json({ message: 'Forbidden: You do not own this resource' });
      }

      req.resource = resource;
      next();
    } catch (error) {
      return res.status(500).json({ message: 'Ownership check failed', error: error.message });
    }
  };
};

module.exports = { protect, authorizeRoles, checkOwnership };
