import React, { useEffect, useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { resetApiState, selectIdentity } from "@/components/store/apiSlice";
import { useWorldAnvilAPI } from "@/components/api/worldanvil";
import {
  selectSessionStatus,
  setSessionStatus,
} from "@/components/store/authSlice";
import {
  endSession,
  establishSession,
} from "@/components/auth/session-client";

import "./identity.scss";

const IdentityForm = () => {
  const dispatch = useDispatch();

  const sessionStatus = useSelector(selectSessionStatus);
  const identity = useSelector(selectIdentity);
  const [placeholderToken, setPlaceholderToken] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const worldAnvilAPI = useWorldAnvilAPI();

  useEffect(() => {
    if (sessionStatus !== "authenticated" || identity.success) {
      return;
    }

    const fetchData = async () => {
      try {
        const identityData = await worldAnvilAPI.verifyIdentity();
        await worldAnvilAPI.getWorlds(identityData.id);
      } catch (error) {
        console.error(error);
        // A rejected token must not stay in the session cookie.
        await endSession();
        dispatch(resetApiState());
        dispatch(setSessionStatus("anonymous"));
        setFormError(
          "That token was rejected by World Anvil. Please check it and try again.",
        );
      }
    };

    fetchData();
  }, [sessionStatus, identity.success, worldAnvilAPI, dispatch]);

  const setupAuthentication = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const token = placeholderToken.trim();

    if (!token) {
      setFormError("Enter your World Anvil authentication token.");
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      // The token is handed to the server once and stored in an HttpOnly
      // cookie, so it is never kept in JavaScript or Redux.
      await establishSession(token);
      dispatch(resetApiState());
      dispatch(setSessionStatus("authenticated"));
      setPlaceholderToken("");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to start a session. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container identity-container">
      <div className="row">
        <div className="col">
          <h1>{"Brigid's Anvil"}</h1>
          <h3>{"Authentication"}</h3>
          <Form onSubmit={setupAuthentication}>
            <Form.Group className="mb-3" controlId="formAuthToken">
              {
                "To be able to collect your articles, we need your authentication token. It's good practice to create a new authentication token for every new application, and to delete them when you're done - just in case. "
              }
              <span>
                {"You can get your authentication token "}
                <a href="https://www.worldanvil.com/api/auth/key">{"here"}</a>
                {"."}
              </span>
              <br />
              <br />
              <Form.Label>Authentication Token</Form.Label>
              <Form.Control
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter WorldAnvil Authentication Token"
                value={placeholderToken}
                onChange={(e) => setPlaceholderToken(e.target.value)}
              />
              <Form.Text className="text-muted">
                {"Do not share this with anyone else!"}
              </Form.Text>
            </Form.Group>
            {formError && (
              <Alert variant="danger" role="alert">
                {formError}
              </Alert>
            )}
            <Button variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Submit"}
            </Button>
          </Form>
        </div>
      </div>
    </div>
  );
};

export default IdentityForm;
