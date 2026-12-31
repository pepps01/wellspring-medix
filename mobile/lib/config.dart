/// Where the Wellspring-Medix API lives. Change this to point the app at another server.
const String apiBase = 'https://wellspring-api-v9rc.onrender.com';

/// Product photos are public on the API, so the app loads them directly.
String productImageUrl(String imageId) => '$apiBase/catalog/images/$imageId';
