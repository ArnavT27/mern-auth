import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';
const AppContext = createContext();


// Provider component
export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Check if user is authenticated on app load
  useEffect(() => {
    checkAuthStatus();
  }, []);

  // Check authentication status
  const checkAuthStatus = async () => {
    try {
      setIsLoading(true);
      // With httpOnly cookies, we don't check the cookie on client side
      // Instead, we directly call the backend which will read the httpOnly cookie
      
      // Verify token with server
      const response = await axios.get('http://127.0.0.1:8000/api/auth/check-auth', {
        withCredentials: true
      });

      console.log('Auth check response:', response.data);

      if (response.data.status === 'success') {
        setUser(response.data.user);
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch (err) {
      console.error('Auth check failed:', err.response?.data || err.message);
      setIsAuthenticated(false);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  

 

  // Clear error function
  const clearError = () => {
    setError(null);
  };

  // Get user data
  const getUser = () => {
    return user;
  };

  // Check if user is verified
  const isUserVerified = () => {
    return user?.isVerified || false;
  };

  // Context value
  const value = {
    // State
    user,
    isAuthenticated,
    isLoading,
    error,
    setIsLoading,
    setUser,
    setIsAuthenticated,
    setError,
    
    // Functions
  
    checkAuthStatus,
    clearError,
    getUser,
    isUserVerified,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};

export default AppContext;