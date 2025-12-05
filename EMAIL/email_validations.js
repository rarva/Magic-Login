// EMAIL/email_validations.js
// Basic email normalization and validation utilities
function normalizeEmail(email) {
	if (!email) return '';
	try { return email.trim().toLowerCase().normalize('NFC'); }
	catch (e) { return email.trim().toLowerCase(); }
}

function isValidEmailSimple(email) {
	if (!email) return false;
	return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

// Export for Node
if (typeof module !== 'undefined' && module.exports) {
	module.exports = { normalizeEmail, isValidEmailSimple };
}

// Expose in browser global for client code
if (typeof window !== 'undefined') {
	window.EmailValidators = window.EmailValidators || {};
	window.EmailValidators.normalizeEmail = normalizeEmail;
	window.EmailValidators.isValidEmailSimple = isValidEmailSimple;
}

