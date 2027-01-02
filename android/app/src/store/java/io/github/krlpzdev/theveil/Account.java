package io.github.krlpzdev.theveil;

import android.os.CancellationSignal;
import android.util.Log;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * His Google account (src/game/cloud.js). Google refuses its page inside an application: the phone asks him itself, and what it gets, a proof good for an hour, is handed to the page, that signs in with it.
 * Google only answers an application it knows: its name and the SHA-1 of the key that signed it have to be written in the Firebase project.
 */
final class Account {
    interface Tells { void says(String json); }
    /** The web client of the Firebase project: for whom the proof is made. It is public, as the rest of src/data/cloud.js. */
    private static final String FOR = "3381733776-90pi1jhveef2qnk6qebb6s9rr1dr2212.apps.googleusercontent.com";

    private final Veil at;
    private final Tells page;
    private final CredentialManager phone;
    private CancellationSignal asking;

    Account(Veil at, Tells page) { this.at = at; this.page = page; phone = CredentialManager.create(at); }

    void enters() {
        if (asking != null) asking.cancel();
        CancellationSignal mine = asking = new CancellationSignal();
        GetCredentialRequest ask = new GetCredentialRequest.Builder().addCredentialOption(new GetSignInWithGoogleOption.Builder(FOR).build()).build();
        phone.getCredentialAsync(at, ask, mine, at.getMainExecutor(), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
            @Override public void onResult(GetCredentialResponse r) { if (mine != asking) return; asking = null; tells("token", token(r.getCredential())); }
            @Override public void onError(GetCredentialException e) { if (mine != asking) return; asking = null; Log.w("Veil", "account: " + e.getType() + " " + e.getMessage()); tells("what", e instanceof GetCredentialCancellationException ? "closed" : "lost"); }
        });
    }

    /** The next time he is asked which account again. */
    void leaves() {
        phone.clearCredentialStateAsync(new ClearCredentialStateRequest(), null, at.getMainExecutor(), new CredentialManagerCallback<Void, ClearCredentialException>() {
            @Override public void onResult(Void r) { }
            @Override public void onError(ClearCredentialException e) { }
        });
    }

    private static String token(Credential c) {
        if (!(c instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) return null;
        try { return GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(); } catch (RuntimeException e) { return null; }
    }

    private void tells(String key, String value) {
        if (at.isDestroyed()) return;
        try { page.says((value == null ? new JSONObject().put("what", "lost") : new JSONObject().put(key, value)).toString()); } catch (JSONException e) { /* there is nothing in it that cannot be written */ }
    }
}
