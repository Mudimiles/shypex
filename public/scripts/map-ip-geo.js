{/* <div class="mapbox">
            <div id="map"></div>
        </div> */}


  // Initialize map
  const map = L.map('map', {
    worldCopyJump: false,
    maxBounds: [[-90, -180], [90, 180]],
    maxBoundsViscosity: 1.0,
    zoomControl: true
  }).setView([20, 0], 2);

  // 🗺️ Map themes
  const lightTiles = L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    { attribution: '', subdomains: 'abcd', maxZoom: 19 }
  );

  const darkTiles = L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    { attribution: '', subdomains: 'abcd', maxZoom: 19 }
  );

  const isDark = document.body.classList.contains('darkmode');
  const activeTiles = isDark ? darkTiles : lightTiles;
  activeTiles.addTo(map);

  const tileLayers = { lightTiles, darkTiles };

  // 🎨 Map colors based on mode
  function getMapColors() {
    const dark = document.body.classList.contains('darkmode');
    return dark
      ? { color: "#FFD700", pulseColor: "#FFA500" } // gold/orange for dark
      : { color: "#FF8C00", pulseColor: "#FFD700" }; // orange/gold for light
  }

  // 🌗 Theme toggle listener
  const mapdarkModeToggle = document.querySelector('#dark-mode-toggle');
  mapdarkModeToggle.addEventListener('click', () => {
    setTimeout(() => {
      const darkActive = document.body.classList.contains('darkmode');
      if (darkActive) {
        map.removeLayer(tileLayers.lightTiles);
        map.addLayer(tileLayers.darkTiles);
      } else {
        map.removeLayer(tileLayers.darkTiles);
        map.addLayer(tileLayers.lightTiles);
      }
    }, 250);
  });

  // 🌍 Continent coordinates
  const continents = {
    "Africa": [1.6508, 17.6874],
    "Europe": [54.5260, 15.2551],
    "Asia": [34.0479, 100.6197],
    "North America": [54.5260, -105.2551],
    "South America": [-8.7832, -55.4915],
    "Australia": [-25.2744, 133.7751]
  };

  // 🔸 Add pulsing continent markers
  for (const name in continents) {
    L.marker(continents[name], {
      icon: L.divIcon({
        className: '',
        html: '<div class="pulse-dot"></div>',
        iconSize: [14, 14]
      })
    }).addTo(map).bindPopup(name);
  }

  // 🔹 Generate arc points
  function getArcPoints(start, end, segments = 50, height = 15) {
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      let lat = start[0] + t * (end[0] - start[0]);
      let lng = start[1] + t * (end[1] - start[1]);
      lat += Math.sin(Math.PI * t) * height;
      points.push([lat, lng]);
    }
    return points;
  }

  // 🌐 Draw animated arcs
  const { color, pulseColor } = getMapColors();
  const keys = Object.keys(continents);
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const arcPoints = getArcPoints(continents[keys[i]], continents[keys[j]]);
      L.polyline.antPath(arcPoints, {
        delay: 1200,
        dashArray: [10, 20],
        weight: 3,
        color,
        pulseColor
      }).addTo(map);
    }
  }

  // ===============================================
  // 📍 OPTION 1: Device Geolocation (Default)
  // ===============================================
  async function addUserLocationMarker() {
    if (!navigator.geolocation) {
      console.warn("Geolocation not supported by this browser");
      return;
    }

    navigator.geolocation.getCurrentPosition(async (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      map.setView([lat, lon], 5);

      // Reverse geocode to get state and country
      let locationText = "Your Location";
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`);
        const data = await res.json();
        const state = data.address.state || data.address.region || "";
        const country = data.address.country || "";
        locationText = [state, country].filter(Boolean).join(", ");
      } catch (err) {
        console.warn("Reverse geocoding failed:", err);
      }

      const isDarkMode = document.body.classList.contains('darkmode');
      const pinColor = isDarkMode ? '#FFD700' : '#FF8C00';

      const userIcon = L.divIcon({
        className: 'user-pin',
        html: `
          <div style="
            width: 18px; height: 18px;
            background: ${pinColor};
            border-radius: 50%;
            box-shadow: 0 0 15px ${pinColor};
            animation: pulse 1.5s infinite;
          "></div>
        `,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const marker = L.marker([lat, lon], { icon: userIcon }).addTo(map);
      marker.bindPopup(`<b>${locationText}</b>`).openPopup();
    }, (error) => {
      console.warn("Geolocation error:", error);
    });
  }

  addUserLocationMarker();


  // =================================================
  // 📍 OPTION 2: IP-based Location (Commented Out)
  // =================================================
  /*
  async function addIPLocationMarker() {
    try {
      const res = await fetch("https://ipapi.co/json/");
      const data = await res.json();
      const lat = data.latitude;
      const lon = data.longitude;
      const locationText = `${data.region}, ${data.country_name}`;

      map.setView([lat, lon], 5);

      const isDarkMode = document.body.classList.contains('darkmode');
      const pinColor = isDarkMode ? '#FFD700' : '#FF8C00';

      const userIcon = L.divIcon({
        className: 'user-pin',
        html: `
          <div style="
            width: 18px; height: 18px;
            background: ${pinColor};
            border-radius: 50%;
            box-shadow: 0 0 15px ${pinColor};
            animation: pulse 1.5s infinite;
          "></div>
        `,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const marker = L.marker([lat, lon], { icon: userIcon }).addTo(map);
      marker.bindPopup(`<b>${locationText}</b>`).openPopup();
    } catch (err) {
      console.warn("IP location lookup failed:", err);
    }
  }

  // 👉 To use IP-based location instead of GPS:
  // 1. Comment out: addUserLocationMarker();
  // 2. Uncomment below line:
  // addIPLocationMarker();
  */
