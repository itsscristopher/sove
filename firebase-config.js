/*
  Sove · conexión con la base de datos (Firebase Firestore)

  1) Entra a https://console.firebase.google.com y crea un proyecto.
  2) En el proyecto: Compilación → Firestore Database → Crear base de datos.
  3) Pestaña "Reglas": pega el contenido del archivo firestore.rules y pulsa Publicar.
  4) Configuración del proyecto (engranaje) → "Tus apps" → icono Web (</>) → registra la app
     y copia los valores de "firebaseConfig" aquí abajo.

  Mientras tenga los valores de ejemplo (PEGA_AQUI...), Sove funciona en "modo local":
  guarda todo solo en el teléfono donde la abras, sin compartir con tu pareja.
*/
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDu4aGGBflWln6IIi77-AEB5oBfkLOG-tU",
  authDomain: "sove-357f3.firebaseapp.com",
  projectId: "sove-357f3",
  storageBucket: "sove-357f3.firebasestorage.app",
  messagingSenderId: "43698447714",
  appId: "1:43698447714:web:f2637bb2b8d6d93883f83b"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
