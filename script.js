document.getElementById('customerForm').addEventListener('submit', function(e) {
    e.preventDefault();  // Prevent form from submitting traditionally

    const customerData = {
        name: document.getElementById('name').value,
        email: document.getElementById('email').value,
        coffeePreference: document.getElementById('coffee_preference').value,
        roastLevel: document.getElementById('roast_level').value,
        sugarLevel: document.getElementById('sugar_level').value
    };

    displayData(customerData);
    this.reset();  // Reset form after submission
});

function displayData(data) {
    const dataDisplay = document.getElementById('dataDisplay');
    dataDisplay.innerHTML = `
        <h3>Customer Data</h3>
        <ul>
            <li><strong>Name:</strong> ${data.name}</li>
            <li><strong>Email:</strong> ${data.email}</li>
            <li><strong>Coffee Preference:</strong> ${data.coffeePreference}</li>
            <li><strong>Roast Level:</strong> ${data.roastLevel}</li>
            <li><strong>Sugar Level:</strong> ${data.sugarLevel}</li>
        </ul>
    `;
}
