// Questo file contiene la logica principale di login e registrazione,
// ora completamente migrata per usare Firebase Firestore per la persistenza dei dati.

// Riferimenti globali a Firebase (saranno popolati dallo script in index.html)
let db;
let auth;
let appId;
let isAuthReady = false;

// Funzione per attendere l'inizializzazione di Firebase
function waitForFirebase() {
    return new Promise(resolve => {
        // Controlla se le variabili sono già state impostate (se lo script HTML è veloce)
        if (window.isAuthReady) {
            db = window.db;
            auth = window.auth;
            appId = window.appId;
            isAuthReady = true;
            return resolve();
        }
        
        // Altrimenti, attende l'evento 'firebase-ready' generato nello script di index.html
        window.addEventListener('firebase-ready', () => {
            db = window.db;
            auth = window.auth;
            appId = window.appId;
            isAuthReady = true;
            resolve();
        });
    });
}

// Inizializza la lingua all'avvio (funzione esportata per essere chiamata dopo l'auth in index.html)
window.initializeLanguage = function() {
    // Usiamo ancora localStorage solo per la preferenza della lingua, non per i dati utente
    const savedLang = localStorage.getItem('language') || 'it'; // Default italiano
    setLanguage(savedLang);
};

// Funzione principale che inizializza la logica una volta che Firebase è pronto
async function initializeAppLogic() {
    console.log("Attendendo l'inizializzazione di Firebase...");
    await waitForFirebase();
    console.log("Firebase e Firestore sono pronti.");

    // Funzione helper per ottenere il riferimento alla collezione Utenti
    // Salviamo gli utenti nella collezione 'users' sotto il percorso privato dell'app
    function getUsersCollectionRef() {
        const userId = auth.currentUser?.uid || 'anonymous';
        // Il percorso è /artifacts/{appId}/users/{userId}/users
        return collection(db, `artifacts/${appId}/users/${userId}/users`);
    }

    // Logica per il pulsante "Accedi"
    document.getElementById('loginForm').addEventListener('submit', async function(event) {
        event.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        const lang = localStorage.getItem('language') || 'it';

        try {
            const usersRef = getUsersCollectionRef();
            // Query per trovare l'utente con l'username specificato
            const q = query(usersRef, where("username", "==", username));
            const querySnapshot = await getDocs(q);

            let userFound = false;

            querySnapshot.forEach(doc => {
                const userData = doc.data();
                // Controlla la password
                if (userData.password === password) {
                    userFound = true;
                    // Salviamo l'username nel localStorage per mantenere lo stato di accesso
                    localStorage.setItem('currentUsername', userData.username);
                }
            });

            if (userFound) {
                showMessage(translations[lang].loginSuccess);
                // Reindirizza alla pagina di benvenuto (cambia questo se la pagina è diversa)
                // window.location.href = 'pubblici.html';
                console.log("Accesso effettuato per:", username);
            } else {
                showMessage(translations[lang].loginError, true);
            }
        } catch (error) {
            console.error("Errore durante il login (Firestore):", error);
            showMessage("Errore di rete o database. Riprova.", true);
        }
    });

    // Logica per il pulsante "Registrati" (nel form di registrazione)
    document.getElementById('signupForm').addEventListener('submit', async function(event) {
        event.preventDefault();
        const username = document.getElementById('signup-username').value;
        const password = document.getElementById('signup-password').value;
        const lang = localStorage.getItem('language') || 'it';

        try {
            const usersRef = getUsersCollectionRef();

            // 1. Controlla se l'username esiste già
            const q = query(usersRef, where("username", "==", username));
            const querySnapshot = await getDocs(q);
            
            if (!querySnapshot.empty) {
                showMessage(translations[lang].signupUsernameExists, true);
                return;
            }

            // 2. Aggiunge il nuovo utente a Firestore
            await addDoc(usersRef, { 
                username: username, 
                password: password, // NOTA: Le password non vanno MAI salvate in chiaro in un'app reale.
                isAdmin: false, 
                createdAt: new Date().toISOString()
            });
            
            showMessage(translations[lang].signupSuccess, false);
            
            // Dopo la registrazione, torna al modulo di login
            setTimeout(() => {
                toggleForms(true);
                document.getElementById('login-username').value = username;
                document.getElementById('signup-username').value = '';
                document.getElementById('signup-password').value = '';
            }, 1000);

        } catch (error) {
            console.error("Errore durante la registrazione (Firestore):", error);
            showMessage("Errore durante la registrazione. Riprova.", true);
        }
    });
    
    // Logica per il pulsante "Registrati" (nel form di login)
    document.getElementById('show-signup').addEventListener('click', function(event) {
        event.preventDefault();
        toggleForms(false);
    });

    // Logica per il pulsante "Accedi" (nel form di registrazione)
    document.getElementById('show-login').addEventListener('click', function(event) {
        event.preventDefault();
        toggleForms(true);
    });

    // Logica per mostrare/nascondere il menu a tendina delle lingue
    document.getElementById('language-dropdown-button').addEventListener('click', () => {
        document.getElementById('language-dropdown-menu').classList.toggle('hidden');
    });

    // Logica per la selezione di una lingua dal menu a tendina
    document.querySelectorAll('.lang-option').forEach(button => {
        button.addEventListener('click', (event) => {
            const selectedLang = event.currentTarget.dataset.lang;
            const selectedText = event.currentTarget.dataset.text;
            const selectedFlagSrc = event.currentTarget.querySelector('img').src;

            // Nasconde il menu a tendina
            document.getElementById('language-dropdown-menu').classList.add('hidden');
            
            // Aggiorna il testo e la bandiera del pulsante principale
            document.getElementById('selected-lang-text').textContent = selectedText;
            document.getElementById('selected-lang-flag').src = selectedFlagSrc;

            // Imposta la lingua
            setLanguage(selectedLang);
        });
    });

}

// Avvia l'app
initializeAppLogic();
