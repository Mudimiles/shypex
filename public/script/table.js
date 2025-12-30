document.getElementById('tableFilter').addEventListener('change', function() {
            const filterValue = this.value.toLowerCase();
            const rows = document.querySelectorAll('.txn-table tbody tr');
            rows.forEach(row => {
            const rowStatus = row.getAttribute('data-status');
            if (filterValue === 'all' || rowStatus === filterValue) {
                row.style.display = '';
            } else {
                row.style.display = 'none';
            }
            });
        });