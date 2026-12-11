import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./account-tests',outputDir:'./test-results/accounts',timeout:30000,
  use:{baseURL:'http://127.0.0.1:5174',channel:'chrome',headless:true},
  webServer:{command:'npm run dev -- --port 5174',url:'http://127.0.0.1:5174',reuseExistingServer:false,
    env:{VITE_LOCAL_MODE:'false',VITE_FIREBASE_API_KEY:'test-review-public-key',VITE_FIREBASE_AUTH_DOMAIN:'demo-review.firebaseapp.com',VITE_FIREBASE_PROJECT_ID:'demo-review',VITE_FIREBASE_APP_ID:'1:123:web:review'}},
  reporter:'list',
});
