import type { Config } from "tailwindcss";

// Les couleurs pointent toutes vers les variables de app/globals.css :
// aucun code couleur n'est écrit ici ni dans les composants.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    // Largeurs du cahier des charges : tablette à partir de 600 px, ordinateur à partir de 1024 px.
    screens: {
      sm: "600px",
      lg: "1024px",
    },
    colors: {
      transparent: "transparent",
      current: "currentColor",
      green: {
        700: "var(--green-700)",
        600: "var(--green-600)",
        100: "var(--green-100)",
      },
      yellow: {
        500: "var(--yellow-500)",
        100: "var(--yellow-100)",
      },
      white: "var(--white)",
      bg: "var(--bg)",
      ink: {
        DEFAULT: "var(--ink)",
        muted: "var(--ink-muted)",
      },
      line: "var(--line)",
      danger: "var(--danger)",
      band: "var(--band)",
      on: {
        band: "var(--on-band)",
        "band-muted": "var(--on-band-muted)",
        green: "var(--on-green)",
        yellow: "var(--on-yellow)",
        danger: "var(--on-danger)",
      },
      overlay: "var(--overlay)",
    },
    extend: {
      fontFamily: {
        titre: ["var(--font-poppins)", "system-ui", "sans-serif"],
        texte: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        carte: "22px",
        champ: "14px",
      },
      boxShadow: {
        carte: "var(--shadow)",
      },
      fontSize: {
        mention: ["12px", "16px"],
        petit: ["14px", "20px"],
      },
      animation: {
        monter: "monter 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        apparaitre: "apparaitre 180ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
