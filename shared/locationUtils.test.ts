import { describe, expect, it } from "vitest";
import { formatDetectedLocation, locationErrorMessage } from "./locationUtils";

describe("location utilities", () => {
  it("formats detected coordinates for the existing location field", () => {
    expect(formatDetectedLocation({ lat: 28.613923, lng: 77.209045 })).toBe("Current location: 28.61392, 77.20905");
  });

  it("returns the required permission and service fallback messages", () => {
    expect(locationErrorMessage(1)).toBe("Location permission was denied. Please allow location access or select your location manually.");
    expect(locationErrorMessage(2)).toBe("Unable to detect your location. Please select your location manually.");
  });
});
