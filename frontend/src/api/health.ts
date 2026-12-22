// Define the expected structure of FastAPI's health response.
//
// An interface is a TypeScript construct that describes
// the properties and types an object should contain.
export interface HealthResponse {
  status: string
  service: string
}


// An asynchronous function performs operations that may take time,
// such as waiting for an HTTP response.
//
// Promise<HealthResponse> means the function eventually returns
// an object matching the HealthResponse interface.
//
// The optional AbortSignal allows the caller to cancel the request.
export async function getHealth(
  signal?: AbortSignal
): Promise<HealthResponse> {

  // fetch() is the browser's built-in HTTP request function.
  // The default HTTP method is GET.
  //
  // await pauses this asynchronous function until the response
  // arrives without blocking the rest of the user interface.
  const response = await fetch('/api/health', { signal })

  // fetch() does not automatically throw for HTTP errors.
  // response.ok is true for successful HTTP status codes (200-299).
  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`)
  }

  // Convert the JSON response into a JavaScript object.
  // The type assertion tells TypeScript its expected structure.
  // This does not perform runtime schema validation.
  return response.json() as Promise<HealthResponse>
}