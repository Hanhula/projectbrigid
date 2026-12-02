import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { articleSlice } from "@/components/store/articlesSlice";
import DebouncedDropdown from "@/components/ui/ArticleEdit/EditComponents/debounced-dropdown";

describe("DebouncedDropdown relationship values", () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    const updateDepthWarnings = consoleErrorSpy.mock.calls.filter((call) =>
      String(call[0]).includes("Maximum update depth exceeded"),
    );
    consoleErrorSpy.mockRestore();

    // React only warns for a render loop, so assert on the warning explicitly.
    expect(updateDepthWarnings).toHaveLength(0);
  });

  const world = { id: "world-1", title: "World" } as any;

  const relatedArticles = [
    { id: "person-1", title: "Ari", entityClass: "Person" },
    { id: "person-2", title: "Bram", entityClass: "Person" },
  ] as any[];

  const createStore = () =>
    configureStore({
      reducer: { [articleSlice.name]: articleSlice.reducer },
      preloadedState: {
        [articleSlice.name]: {
          ...articleSlice.getInitialState(),
          worldArticlesById: {
            [world.id]: { world, articles: relatedArticles },
          },
        },
      } as any,
    });

  const renderDropdown = (article: any, isMulti: boolean) => {
    const store = createStore();

    render(
      <Provider store={store}>
        <DebouncedDropdown
          world={world}
          article={article}
          fieldIdentifier="related"
          entityClass={["Person"]}
          isMulti={isMulti}
        />
      </Provider>,
    );

    return store;
  };

  // Regression: syncing local state from a freshly created array on every render
  // caused an update-depth loop for every multi-value relationship field.
  test("renders populated multi-value selections without looping", () => {
    renderDropdown(
      {
        id: "article-1",
        related: [{ id: "person-1" }, { id: "person-2" }],
      },
      true,
    );

    expect(screen.getByText("Ari")).toBeInTheDocument();
    expect(screen.getByText("Bram")).toBeInTheDocument();
  });

  test("renders an empty multi-value dropdown without looping", () => {
    renderDropdown({ id: "article-1", related: undefined }, true);

    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  test("keeps the selected value after the sync effect runs", () => {
    renderDropdown({ id: "article-1", related: { id: "person-1" } }, false);

    expect(screen.getByText("Ari")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.click(screen.getByText("Bram"));

    expect(screen.getByText("Bram")).toBeInTheDocument();
    expect(screen.queryByText("Ari")).not.toBeInTheDocument();
  });

  test("reflects an externally updated article value", () => {
    const store = createStore();
    const article = { id: "article-1", related: { id: "person-1" } } as any;

    const { rerender } = render(
      <Provider store={store}>
        <DebouncedDropdown
          world={world}
          article={article}
          fieldIdentifier="related"
          entityClass={["Person"]}
        />
      </Provider>,
    );

    expect(screen.getByText("Ari")).toBeInTheDocument();

    rerender(
      <Provider store={store}>
        <DebouncedDropdown
          world={world}
          article={{ ...article, related: { id: "person-2" } }}
          fieldIdentifier="related"
          entityClass={["Person"]}
        />
      </Provider>,
    );

    expect(screen.getByText("Bram")).toBeInTheDocument();
  });
});
