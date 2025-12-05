// login.js
// Handles login form behavior: normalization, validation, send request, resend cooldown.
(function () {
	const form = document.getElementById('login-form');
	if (!form) return;

	// Ensure redirect-to is absolute and uses the current page origin.
	// Supabase expects an absolute `redirectTo` URL; a relative value like
	// `/admin/providers` can cause the provider to use a different default
	// origin (eg. localhost:8000). Convert relative paths to the current
	// `location.origin` so dev servers (5500) are preserved.
	(function ensureRedirectIsAbsolute(){
		const redirectInput = document.getElementById('redirect-to');
		if (!redirectInput) return;
		const v = (redirectInput.value || '').trim();
		if (!v) return;
		// If it already looks like an absolute URL, do nothing.
		if (/^https?:\/\//i.test(v)) return;
		// If it starts with a hash (single-page app route), prefix with current origin+pathname
		if (v.charAt(0) === '#') {
			// Keep existing pathname so hash routes land on the same page (e.g. index.html#...)
			redirectInput.value = `${location.protocol}//${location.hostname}${location.port ? ':' + location.port : ''}${location.pathname}${v}`;
			return;
		}
		// If it starts with a slash, prefix with the current origin (including port).
		if (v.charAt(0) === '/') {
			redirectInput.value = `${location.protocol}//${location.hostname}${location.port ? ':' + location.port : ''}${v}`;
		}
	})();

	function setStatus(messageKey, isError) {
		const status = document.getElementById('login-status');
		if (!status) return;
		// Clear when no message provided
		if (!messageKey) {
			status.textContent = '';
			status.classList.toggle('text-error', !!isError);
			status.classList.toggle('text-success', false);
			status.classList.add('text-muted');
			return;
		}

		// If messageKey contains spaces it's likely a literal message from server, so avoid i18n lookup
		let text = '';
		if (typeof messageKey === 'string' && messageKey.indexOf(' ') >= 0) {
			text = messageKey;
		} else if (window.Strings) {
			const t = window.Strings.get(messageKey);
			text = (t && t.length) ? t : (messageKey || '');
		} else {
			text = messageKey || '';
		}
		status.textContent = text;
		status.classList.toggle('text-error', !!isError);
		status.classList.toggle('text-success', !isError && !!messageKey);
		// Ensure semantic classes override the default muted style
		if (status.classList.contains('text-success') || status.classList.contains('text-error')) {
			status.classList.remove('text-muted');
		} else {
			status.classList.add('text-muted');
		}
	}

	function markInputError(hasError) {
		const input = document.getElementById('login-email');
		if (!input) return;
		input.classList.toggle('input-error', !!hasError);
	}

	function showFieldError(msg) {
		const el = document.getElementById('login-email-error');
		if (!el) return;
		el.textContent = msg;
		markInputError(!!(msg && msg.length));
	}

	function normalizeEmail(raw) {
		if (window.EmailValidators && typeof window.EmailValidators.normalizeEmail === 'function') {
			return window.EmailValidators.normalizeEmail(raw);
		}
		if (!raw) return '';
		try { return raw.trim().toLowerCase().normalize('NFC'); }
		catch (e) { return raw.trim().toLowerCase(); }
	}

	async function sendMagicLink(email) {
		// Endpoint expected to exist on server: POST /api/auth/send-magic-link
		const redirectInput = document.getElementById('redirect-to');
		const redirectTo = redirectInput ? redirectInput.value : undefined;
		const payload = redirectTo ? { email, redirectTo } : { email };

		// If frontend is served from a different origin (eg. live-server on :5500),
		// default to the backend on :3000 during local development. When the app
		// is served from the API origin, use a relative path.
		const apiBase = window.API_BASE || ((location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.port && location.port !== '3000' ? 'http://localhost:3000' : '');
		const url = apiBase ? `${apiBase}/api/auth/send-magic-link` : '/api/auth/send-magic-link';
		const resp = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		return resp;
	}

	let resendTimer = null;
	function startResendCooldown(seconds) {
	const btn = document.getElementById('login-resend');
	if (!btn) return;
	// Show ghost style during cooldown
	btn.classList.add('ghost');
	btn.disabled = true;
	let remaining = seconds;
	const base = window.Strings ? window.Strings.get('login.resend') || 'Resend' : 'Resend';
	btn.textContent = `${base} (${remaining})`;
	resendTimer = setInterval(() => {
		remaining -= 1;
		if (remaining <= 0) {
			clearInterval(resendTimer); resendTimer = null; btn.disabled = false;
			btn.textContent = base;
			// End of cooldown: switch to normal button style
			btn.classList.remove('ghost');
			return;
		}
		btn.textContent = `${base} (${remaining})`;
	}, 1000);
	}

	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		showFieldError('');
		setStatus('');

		const input = document.getElementById('login-email');
		if (!input) return;
		const raw = input.value || '';
		const email = normalizeEmail(raw);

		if (window.EmailValidators && typeof window.EmailValidators.isValidEmailSimple === 'function') {
			if (!window.EmailValidators.isValidEmailSimple(email)) {
				showFieldError(window.Strings ? window.Strings.get('login.email_invalid') || 'Invalid email' : 'Invalid email');
				return;
			}
		} else {
			if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
				showFieldError(window.Strings ? window.Strings.get('login.email_invalid') || 'Invalid email' : 'Invalid email');
				return;
			}
		}

		const submitBtn = document.getElementById('login-submit');
		if (submitBtn) submitBtn.disabled = true;
		if (window.setBusy) window.setBusy(true);

		try {
			const res = await sendMagicLink(email);
			if (res.ok) {
				setStatus('login.sent_success');
				startResendCooldown(60);
				if (window.loginInit && typeof window.loginInit.showResend === 'function') window.loginInit.showResend(true);
				// Fire confetti (single-line: use existing confetti or load it and fire)
				(window.confetti?confetti(): (function(){var s=document.createElement('script');s.src='/HELPERS/confetti.js';s.async=true;s.onload=function(){try{confetti();}catch(e){}};document.head.appendChild(s);})());
			} else {
				const j = await res.json().catch(() => ({}));
				const errMsg = j.error_description || j.error || (window.Strings ? window.Strings.get('login.send_failed') || 'Failed to send' : 'Failed to send');
				setStatus(errMsg, true);
				// If server indicates the problem is with the email field, highlight it.
				if (j.field === 'email' || /email/i.test(errMsg)) {
					showFieldError(errMsg);
				} else {
					showFieldError('');
				}
			}
		} catch (err) {
			setStatus(err && err.message ? err.message : 'login.send_failed', true);
			// clear field highlight by default on unexpected errors
			showFieldError('');
		} finally {
			if (submitBtn) submitBtn.disabled = false;
			if (window.setBusy) window.setBusy(false);
		}
	});

	const resendBtn = document.getElementById('login-resend');
	if (resendBtn) {
		resendBtn.addEventListener('click', async (e) => {
			e.preventDefault();
			const input = document.getElementById('login-email');
			const email = input ? normalizeEmail(input.value || '') : '';
			if (!email) return;
			if (window.setBusy) window.setBusy(true);
			try {
				const res = await sendMagicLink(email);
				if (res.ok) setStatus('login.resend_sent');
				if (res.ok) (window.confetti?confetti(): (function(){var s=document.createElement('script');s.src='/HELPERS/confetti.js';s.async=true;s.onload=function(){try{confetti();}catch(e){}};document.head.appendChild(s);})());
				else setStatus('login.send_failed', true);
			} catch (err) {
				setStatus('login.send_failed', true);
			} finally { if (window.setBusy) window.setBusy(false); }
		});
	}

})();
