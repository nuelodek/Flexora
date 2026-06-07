# Zynema — Technical Implementation Guide

## Overview

Zynema is a professional streaming platform built with vanilla JavaScript, HTML5, and CSS3. It provides Netflix-style video streaming with custom video player, hero carousel, search, watchlist, and downloads functionality.

## Architecture

### Core Stack
- **Frontend**: HTML5, CSS3 (CSS Grid, Flexbox, Glass-morphism), Vanilla JavaScript (ES2020)
- **API Integration**: RESTful calls to `https://gzmovieboxapi.septorch.tech`
- **Storage**: localStorage for persistence (watchlist, downloads)
- **Mobile**: Capacitor 5+ for Android/iOS support
- **Player**: Custom ZynemaPlayer class (no browser default controls)

### File Structure

```
Flexora/
├── index.html           # Main application shell
├── script.js            # Core app logic (1000+ lines)
├── player.js            # ZynemaPlayer class (1000+ lines)
├── styles.css           # Complete styling system
├── sw.js                # Service worker for PWA
├── manifest.json        # PWA configuration
├── capacitor.config.json # Android build config
├── tsconfig.json        # TypeScript configuration
├── package.json         # Dependencies
└── credentials.txt      # API credentials (gitignore)
```

## Features

### 1. **Homepage with Dynamic Carousels**
- API-driven home page with automatic carousel generation
- Hero banner with auto-rotating featured content (8-second interval)
- Multiple sections: Popular Movies, Series, Action, Comedy, etc.
- Drag-and-scroll carousel navigation

### 2. **Search System**
- Real-time search across movies and TV series
- API integration with `GET /api/search?query=...`
- Watchlist toggle on each result card
- Results sorted by relevance

### 3. **Detail Modal**
- Full-screen modal with comprehensive movie/series information
- Tabs: About, Episodes, Cast, Related Videos
- Dynamic episode/season selector for TV series
- Recommendations carousel at the bottom
- Screenshots gallery from the show/movie
- Cast rendering with actor photos and character names

### 4. **Custom Video Player (ZynemaPlayer)**
Features:
- **Playback Controls**: Play, pause, seek, progress bar
- **Volume Control**: Volume slider, mute toggle
- **Fullscreen & PiP**: Native fullscreen + Picture-in-Picture
- **Speed Control**: 0.5x, 0.75x, 1x, 1.25x, 1.5x, 2x
- **Quality Selector**: Switch between available quality options
- **Keyboard Shortcuts**:
  - `Space`: Play/Pause
  - `→`/`←`: Seek ±10s
  - `↑`/`↓`: Volume ±10%
  - `M`: Toggle mute
  - `F`: Fullscreen
  - `P`: Picture-in-Picture
  - `T`: Theater mode (adaptive player size)

### 5. **Watchlist System**
- Add/remove movies and series from watchlist
- Persistent storage in localStorage (`zynema_wl`)
- Visual indicator on cards and detail modal
- Dedicated watchlist section

### 6. **Downloads Tracking**
- Logs downloaded content with metadata
- Stores quality, file size, and download URL
- Persistent list in localStorage (`zynema_dl`)
- Direct download links (proxied through API)

### 7. **Mobile Responsive Design**
- Bottom navigation bar (62px height) for mobile
- Top navigation hidden on small screens
- Touch-optimized carousel scrolling
- Responsive grid layouts
- Fullscreen detail modal on mobile

## API Integration

### Base Configuration
```javascript
const API_BASE = 'https://gzmovieboxapi.septorch.tech';
const API_KEY  = 'Godszeal';
```

### Available Endpoints

| Endpoint | Purpose | Params |
|----------|---------|--------|
| `/api/homepage` | Homepage data with carousels | - |
| `/api/search` | Search movies/series | `query`, `subjectType`, `page`, `perPage` |
| `/api/item-details` | Movie/series details | `subjectId` |
| `/api/media` | Streaming sources | `subjectId`, `detailPath`, `season`, `episode` |
| `/api/recommendations` | Related content | `subjectId` |
| `/api/proxy` | Image/stream proxy (CORS) | `url` |
| `/api/proxy-download` | Download proxy | `url`, `quality` |

### Request Pattern
```javascript
// All requests include apikey param automatically
const result = await api.get('/api/search', { 
  query: 'Inception',
  subjectType: 'MOVIE',
  page: 1,
  perPage: 24
});
```

## Key Classes & Functions

### ZynemaPlayer (player.js)
```javascript
// Initialize player
const player = new ZynemaPlayer('videoPlayer', {
  autoplay: true,
  preload: 'metadata'
});

// Load and play video
player.load('https://example.com/video.mp4');

// Player methods
player.play()
player.pause()
player.togglePlayPause()
player.setVolume(0.5)
player.toggleMute()
player.seek(e) // From progress bar click
player.skip(10) // Skip 10 seconds
player.setSpeed(1.5)
player.setQuality('1080p')
player.toggleFullscreen()
player.togglePip()
player.destroy()
```

### Storage API (db object)
```javascript
db.getWL()        // Get watchlist array
db.setWL(arr)     // Set watchlist
db.toggleWL(id)   // Toggle item in watchlist
db.getDL()        // Get downloads array
db.setDL(arr)     // Set downloads
db.addDL(item)    // Add download (keeps 300 items max)
```

### Navigation Functions
```javascript
showSection(id)   // Switch between home, search, downloads, watchlist
openDetail({...}) // Open detail modal for movie/series
closeModal()      // Close detail modal
playMedia(sid, dp, isSeries, season, episode) // Stream content
```

## Color Palette & Variables

CSS Variables (defined in styles.css):
```css
--bg: #05070f;           /* Dark background */
--bg-light: #0f1419;     /* Slightly lighter bg */
--accent: #7c3aed;       /* Purple accent */
--accent-r: #ff6b6b;     /* Red accent */
--gold: #f7c948;         /* Gold accent */
--text: #e4e6eb;         /* Primary text */
--text-muted: #8891b8;   /* Muted text */
```

## TypeScript & Build

### Configuration (tsconfig.json)
- **Target**: ES2020
- **Module**: ESNext
- **Strict Mode**: Enabled
- **Source Maps**: Generated
- **Output**: `dist/` directory

### Build Commands (package.json)
```bash
npm start        # Run with http-server on localhost:8080
npm run build    # Compile TypeScript
npm run dev      # Watch TypeScript changes
npm run cap:*    # Capacitor build tasks
```

## Mobile & Android Setup

### Prerequisites
- Node.js 14+
- Java JDK 11+
- Android SDK (API 30+)
- Android Studio

### Setup Steps
```bash
# Install dependencies
npm install

# Add Android platform
npx cap add android

# Build APK
npx cap open android  # Opens Android Studio
# Then build via Android Studio GUI or:
# ./gradlew assembleDebug
```

### Capacitor Plugins Used
- `@capacitor/core` — Core framework
- `@capacitor/android` — Android runtime
- `@capacitor/app` — App lifecycle
- `@capacitor/filesystem` — File access
- `@capacitor/fullscreen` — Fullscreen control
- `@capacitor/keyboard` — Keyboard management
- `@capacitor/network` — Network status
- `@capacitor/status-bar` — Status bar control

## Performance Tips

### Image Optimization
- Use `imgUrl(url, width)` for resizing via API proxy
- Enable lazy loading with `loading="lazy"`
- Images auto-cached by browser

### Carousel Efficiency
- Carousel inner divs contain dynamically generated cards
- Drag/scroll handled with passive event listeners
- Smooth scrolling with CSS transitions

### localStorage Limits
- Watchlist: ~5KB for 1000 items
- Downloads: ~50KB for 300 items
- Check browser quota before operations

## Debugging & Troubleshooting

### Common Issues

**Player not appearing**
- Ensure `player.js` is loaded before `script.js`
- Check if video source URL is accessible
- Check browser console for CORS errors

**Carousel not scrolling**
- Verify CSS overflow is not hidden
- Check if JavaScript event listeners are attached
- Test with mouse drag vs. keyboard navigation

**API returning null**
- Verify API key in `credentials.txt`
- Check network tab for request status codes
- Ensure CORS proxy endpoints are accessible

**Videos not playing**
- Check quality selector for available options
- Verify stream URLs are valid
- Try different quality settings

### Debug Tips
```javascript
// Check watchlist
console.log(db.getWL());

// Check current section
console.log(_currentSection);

// Inspect player state
console.log(_player);

// Check hero carousel
console.log(heroItems, currentHeroIndex);
```

## Security Considerations

⚠️ **Important**: The `credentials.txt` file containing API key should NOT be committed to version control.

```bash
# Add to .gitignore
echo "credentials.txt" >> .gitignore
```

### API Key Rotation
If API key is compromised:
1. Update `API_KEY` constant in `script.js`
2. Or read from secure backend endpoint
3. Rotate key in API management dashboard

## Future Enhancements

1. **User Authentication**
   - Login system with JWT tokens
   - User-specific watchlists across devices
   - Watch history tracking

2. **Offline Support**
   - Download for offline viewing
   - Service worker caching
   - Sync when online

3. **Advanced Filtering**
   - Genre filtering
   - Year range selection
   - Rating filters
   - Language preferences

4. **Social Features**
   - Share watchlist links
   - Rating & reviews
   - Friend activity feed

5. **Performance**
   - Implement virtual scrolling for large lists
   - Add skeleton loading states
   - Optimize bundle size with TypeScript compilation

6. **Analytics**
   - Track user viewing patterns
   - Popular search queries
   - Feature usage metrics

## Support & Maintenance

### Regular Tasks
- Monitor API quota and usage
- Check for deprecated API endpoints
- Update dependencies monthly
- Test on various browsers/devices
- Review console errors in production

### Documentation
- Keep README updated with new features
- Document API changes
- Maintain changelog

---

**Version**: 2.0.0  
**Last Updated**: 2024  
**Platform**: Web (HTML5) + Android (Capacitor)
