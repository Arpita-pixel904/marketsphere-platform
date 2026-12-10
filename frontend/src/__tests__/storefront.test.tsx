import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MarketplaceProvider } from "@/lib/store-context";
import Navbar from "@/components/Navbar";
import StorefrontPage from "@/app/page";
import CartPage from "@/app/cart/page";
import SellerDashboardPage from "@/app/seller/page";
import AiAssistantDrawer from "@/components/AiAssistantDrawer";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() })
}));

describe("Assessment 01: MarketSphere Storefront, Seller UI & AI Assistant", () => {
  test("1. Main success path: search products, add to cart, and complete valid checkout", () => {
    render(
      <MarketplaceProvider>
        <Navbar onOpenAssistant={jest.fn()} />
        <StorefrontPage />
        <CartPage />
      </MarketplaceProvider>
    );

    const searchInput = screen.getByLabelText("Search products");
    fireEvent.change(searchInput, { target: { value: "AeroPulse" } });
    expect(screen.getByText("AeroPulse ANC Wireless Headphones")).toBeInTheDocument();

    const addButtons = screen.getAllByRole("button", { name: "Add to Cart" });
    fireEvent.click(addButtons[0]);
    expect(screen.getByTestId("cart-badge")).toHaveTextContent("1");

    fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Arpita Gupta" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "arpita@example.com" } });
    fireEvent.change(screen.getByLabelText("Shipping Address"), {
      target: { value: "101 FC Road, Deccan Gymkhana, Pune" }
    });

    fireEvent.click(screen.getByRole("button", { name: /Place Order/i }));
    expect(screen.getByText("Your Cart is Empty")).toBeInTheDocument();
  });

  test("2. Invalid input handling: rejects invalid checkout fields cleanly without raw stack traces", () => {
    render(
      <MarketplaceProvider>
        <StorefrontPage />
        <CartPage />
      </MarketplaceProvider>
    );

    const addButtons = screen.getAllByRole("button", { name: "Add to Cart" });
    fireEvent.click(addButtons[0]);

    fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "A" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "bad-email" } });
    fireEvent.click(screen.getByRole("button", { name: /Place Order/i }));

    expect(screen.getByText("Full name must be at least 2 characters")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
  });

  test("3. Authorization boundary: customer role cannot create seller catalog items", () => {
    render(
      <MarketplaceProvider>
        <Navbar onOpenAssistant={jest.fn()} />
        <SellerDashboardPage />
      </MarketplaceProvider>
    );

    fireEvent.change(screen.getByLabelText("Product Name"), { target: { value: "Smart Lamp" } });
    fireEvent.change(screen.getByLabelText("SKU"), { target: { value: "LMP-01" } });
    fireEvent.change(screen.getByLabelText("Product Description"), {
      target: { value: "Dimmable desk lamp with USB charging port." }
    });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Stock"), { target: { value: "10" } });

    fireEvent.click(screen.getByRole("button", { name: "Publish Listing" }));
    expect(
      screen.getByText("Unauthorized: Seller or Admin role required to add catalog items.")
    ).toBeInTheDocument();
  });

  test("4. Failure path: AI provider unavailability degrades gracefully without blocking storefront", async () => {
    global.fetch = jest.fn().mockRejectedValueOnce(new Error("Network timeout"));

    render(
      <MarketplaceProvider>
        <StorefrontPage />
        <AiAssistantDrawer isOpen={true} onClose={jest.fn()} />
      </MarketplaceProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Ask about products/i), {
      target: { value: "Compare headphones" }
    });
    fireEvent.click(screen.getByLabelText("Send message"));

    await waitFor(() => {
      expect(
        screen.getByText("AI service unavailable. Storefront and checkout remain unaffected.")
      ).toBeInTheDocument();
    });

    // Core storefront remains operational
    expect(screen.getByText("AeroPulse ANC Wireless Headphones")).toBeInTheDocument();
  });
});