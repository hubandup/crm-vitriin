/**
 * Second facteur (application d'authentification) exigé après le code reçu par email.
 *
 * Suspendu le 10 décembre 2026 à la demande de Charles : la connexion se fait avec le seul code email.
 * Pour le rétablir, deux gestes à faire ensemble :
 *   1. passer cette valeur à true ;
 *   2. remettre la condition « aal2 » dans la fonction app.mfa_ok() de la base (voir docs/SECURITE.md).
 * Les écrans de double authentification restent en place et reprennent du service aussitôt.
 */
export const SECOND_FACTOR_REQUIRED: boolean = false;
