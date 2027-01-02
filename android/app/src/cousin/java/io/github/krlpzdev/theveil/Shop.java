package io.github.krlpzdev.theveil;

/** Nothing is sold here, and nothing leads to the network. */
final class Shop {
    interface Tells { void says(String json); }
    static final boolean ONLINE = false;

    Shop(Veil at, Tells page) { }
    boolean owns() { return false; }
    void shops() { }
    void buys() { }
    void restores() { }
    void looks() { }
    void ends() { }
}
