import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CheckoutForm, LoginPanel, ProductCard } from "../components/commerce";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() })
}));

const product = {
  id: "p1",
  name: "Ergo Keyboard Pro",
  slug: "ergo-keyboard-pro",
  category: "Peripherals",
  priceCents: 64990,
  stock: 14,
  rating: 4.8,
  imageUrl: "https://example.com/image.jpg",
  description: "A deterministic product for tests."
};

function mockFetch(status: number, body: unknown) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body)
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ProductCard", () => {
  it("renders stable product information", () => {
    global.fetch = mockFetch(200, {});
    render(<ProductCard product={product} />);
    expect(screen.getByText("Ergo Keyboard Pro")).toBeInTheDocument();
    expect(screen.getByTestId("product-ergo-keyboard-pro")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
  });

  it("disables the add button when the product is out of stock", () => {
    global.fetch = mockFetch(200, {});
    render(<ProductCard product={{ ...product, stock: 0 }} />);
    expect(screen.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  });

  it("shows a success toast after adding to cart", async () => {
    global.fetch = mockFetch(201, { items: [] });
    render(<ProductCard product={product} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Ergo Keyboard Pro added to cart"));
  });

  it("shows a sign-in message when the API returns 401", async () => {
    global.fetch = mockFetch(401, { message: "Authentication required." });
    render(<ProductCard product={product} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Sign in to continue"));
  });
});

describe("LoginPanel", () => {
  function mockAuthFetch(loginResponse: { status: number; body: unknown }) {
    // Route-aware mock: /auth/me is anonymous, /auth/login returns the given response.
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (String(url).includes("/auth/me")) {
        return Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ message: "Authentication required." }) });
      }
      return Promise.resolve({
        ok: loginResponse.status < 300,
        status: loginResponse.status,
        json: () => Promise.resolve(loginResponse.body)
      });
    });
  }

  it("shows an error message for invalid credentials", async () => {
    mockAuthFetch({ status: 401, body: { message: "Invalid email or password." } });
    render(<LoginPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Invalid email or password."));
  });

  it("shows the signed-in user after a successful login", async () => {
    mockAuthFetch({ status: 201, body: { user: { id: "user-customer", name: "Carla Customer", role: "customer" } } });
    render(<LoginPanel />);
    // Wait for the initial /auth/me probe so it does not race with the login result.
    await waitFor(() => expect(screen.getByTestId("session-anonymous")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByTestId("session-user")).toHaveTextContent("Carla Customer"));
  });
});

describe("CheckoutForm", () => {
  it("validates required shipping fields before calling the API", async () => {
    global.fetch = jest.fn();
    render(<CheckoutForm />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Place order" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Shipping name and ZIP are required."));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows the declined payment state", async () => {
    global.fetch = mockFetch(201, { status: "payment_declined", id: "order-12345678" });
    render(<CheckoutForm />);
    fireEvent.click(screen.getByRole("button", { name: "Place order" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Payment declined"));
  });

  it("shows the success state with the order id", async () => {
    global.fetch = mockFetch(201, { status: "paid", id: "order-12345678" });
    render(<CheckoutForm />);
    fireEvent.click(screen.getByRole("button", { name: "Place order" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("placed successfully"));
  });
});
