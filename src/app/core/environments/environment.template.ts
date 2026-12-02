export const environment = {
    production: false,
    supabaseUrl: 'YOUR_SUPABASE_URL_HERE',
    supabaseKey: 'YOUR_SUPABASE_ANON_KEY_HERE',
    /** Хранилище фото: bucket Supabase Storage + внешний CDN (AGENTS §4.5). */
    storage: {
        photoBucket: 'photos',
    },
};
