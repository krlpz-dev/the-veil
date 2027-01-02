package io.github.krlpzdev.theveil;

/** Nobody signs in here: nothing leads to the network. */
final class Account {
    interface Tells { void says(String json); }

    Account(Veil at, Tells page) { }
    void enters() { }
    void leaves() { }
}
