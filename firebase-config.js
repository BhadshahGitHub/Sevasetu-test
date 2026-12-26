/* ==========================================================================
   SevaSetu — Online CSC Portal · firebase-config.js
   Connected to Firebase Project: sevasetu-portal (Spark Free Plan)
   Note: Firebase Web API keys are public client identifiers — real data
   protection is enforced by firestore.rules & storage.rules.
   ========================================================================== */

window.SEVASETU_FIREBASE = {
  ENABLED: true,

  config: {
    apiKey: "AIzaSyC4iwH1ScB2d7zC0y8AIobDcs_l8uCLwAY",
    authDomain: "sevasetu-portal.firebaseapp.com",
    projectId: "sevasetu-portal",
    storageBucket: "sevasetu-portal.firebasestorage.app",
    messagingSenderId: "438274404429",
    appId: "1:438274404429:web:ac0e644ee45e6dac742c04",
    measurementId: "G-RPYN1G307N"
  },

  collections: {
    users: "users",
    operators: "operators",
    services: "services",
    latestForms: "latest_forms",
    requests: "requests",
    feedbackRequests: "feedback_requests",
    auditLogs: "audit_logs"
  },

  roleRoutes: {
    user: "dashboard.html",
    operator: "operator.html",
    admin: "admin.html"
  },

  isConfigured() {
    return (
      this.ENABLED === true &&
      typeof this.config.apiKey === "string" &&
      !this.config.apiKey.startsWith("PASTE_") &&
      !this.config.projectId.startsWith("PASTE_")
    );
  }
};
