// javaScript/mealdetail-back.js - Smart back button handler
document.addEventListener('DOMContentLoaded', function () {
    console.log('Smart back button handler loaded');

    const backBtn = document.getElementById('backBtn');
    if (!backBtn) return;

    // Get the referrer from localStorage
    const referrer = localStorage.getItem('mealReferrer');

    // Set appropriate back link
    if (referrer === 'home') {
        backBtn.href = 'index.html';
        backBtn.innerHTML = '← Back to Home';
    } else if (referrer === 'user-meals') {
        backBtn.href = 'createedit.html';
        backBtn.innerHTML = '← Back to My Meals';
    } else if (referrer === 'discovery') {
        backBtn.href = 'discovery.html';
        backBtn.innerHTML = '← Back to Discovery';
    } else {
        // Default fallback
        backBtn.href = 'index.html';
        backBtn.innerHTML = '← Back to Home';
    }

    console.log(`Back button set to: ${referrer || 'default'}`);
});