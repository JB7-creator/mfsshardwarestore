// =============================================
//   MFS HARDWARE — admin-auth.js
//   SELECT ALL → DELETE → PASTE THIS
// =============================================

var ADMIN_USER = 'MFSALLIANCEAGENCIES';
var ADMIN_PASS = 'MFS@2026';

function adminLogin() {
  var user = document.getElementById('admin-user').value.trim();
  var pass = document.getElementById('admin-pass').value.trim();
  var err = document.getElementById('login-error');

  if (!user || !pass) {
    if (err) err.textContent = 'Please enter username and password';
    return;
  }

  if (user === ADMIN_USER && pass === ADMIN_PASS) {
    localStorage.setItem('adminLoggedIn', 'true');
    localStorage.setItem('adminLoginTime', Date.now());
    window.location.href = '06admin.html';
  } else {
    if (err) err.textContent = 'Invalid username or password';
    document.getElementById('admin-pass').value = '';
    document.getElementById('admin-pass').focus();
  }
}

function togglePass() {
  var input = document.getElementById('admin-pass');
  var icon = document.getElementById('passIcon');
  if (input.type === 'password') {
    input.type = 'text';
    if (icon) icon.className = 'fa fa-eye-slash';
  } else {
    input.type = 'password';
    if (icon) icon.className = 'fa fa-eye';
  }
}

function adminLogout() {
  localStorage.removeItem('adminLoggedIn');
  localStorage.removeItem('adminLoginTime');
  window.location.href = '07admin-login.html';
}

// Auth guard — call this on every protected admin page
function requireAdminAuth() {
  if (localStorage.getItem('adminLoggedIn') !== 'true') {
    window.location.href = '07admin-login.html';
  }
}