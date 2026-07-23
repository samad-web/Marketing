import { useState, useCallback } from 'react';
import { ZodSchema } from 'zod';
import { api } from './api';

interface UseFormOptions<T> {
  initialValues: T;
  schema?: ZodSchema;
  onSubmit: (values: T) => Promise<void>;
}

interface UseFormReturn<T> {
  values: T;
  errors: Record<string, string | undefined>;
  touched: Record<string, boolean>;
  loading: boolean;
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  handleBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  handleSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  reset: () => void;
  setFieldValue: (name: string, value: any) => void;
}

export function useForm<T extends Record<string, any>>({
  initialValues,
  schema,
  onSubmit,
}: UseFormOptions<T>): UseFormReturn<T> {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  const validateField = useCallback(
    (name: string, value: any): string | null => {
      if (!schema) return null;

      try {
        const dataToValidate = { [name]: value };
        const schemaWithPick = (schema as any).pick ? (schema as any).pick({ [name]: true }) : schema;
        schemaWithPick.parse(dataToValidate);
        return null;
      } catch (error: any) {
        return error.errors?.[0]?.message || 'Validation error';
      }
    },
    [schema]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value, type } = e.target as any;
      const fieldValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

      setValues(prev => ({ ...prev, [name]: fieldValue }));

      if (touched[name]) {
        const error = validateField(name, fieldValue);
        setErrors(prev => ({
          ...prev,
          [name]: error || undefined,
        }));
      }
    },
    [touched, validateField]
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name } = e.target;
      setTouched(prev => ({ ...prev, [name]: true }));

      const error = validateField(name, values[name]);
      setErrors(prev => ({
        ...prev,
        [name]: error || undefined,
      }));
    },
    [values, validateField]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();

      if (schema) {
        try {
          schema.parse(values);
        } catch (error: any) {
          const newErrors: Record<string, string> = {};
          error.errors?.forEach((err: any) => {
            const path = err.path.join('.');
            newErrors[path] = err.message;
          });
          setErrors(newErrors);
          return;
        }
      }

      setLoading(true);
      try {
        await onSubmit(values);
        setValues(initialValues);
        setErrors({});
        setTouched({});
      } catch (error: any) {
        console.error('Form submission error:', error);
      } finally {
        setLoading(false);
      }
    },
    [values, schema, onSubmit, initialValues]
  );

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  const setFieldValue = useCallback((name: string, value: any) => {
    setValues(prev => ({ ...prev, [name]: value }));
  }, []);

  return {
    values,
    errors,
    touched,
    loading,
    handleChange,
    handleBlur,
    handleSubmit,
    reset,
    setFieldValue,
  };
}

interface UseApiOptions<T> {
  url: string;
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  onSuccess?: (data: T) => void;
  onError?: (error: Error) => void;
}

interface UseApiReturn<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  execute: (payload?: any) => Promise<T | null>;
  reset: () => void;
}

export function useApi<T = any>({
  url,
  method,
  onSuccess,
  onError,
}: UseApiOptions<T>): UseApiReturn<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const execute = useCallback(
    async (payload?: any): Promise<T | null> => {
      setLoading(true);
      setError(null);

      try {
        let result: T;

        switch (method) {
          case 'get':
            result = await api.get<T>(url);
            break;
          case 'post':
            result = await api.post<T>(url, payload);
            break;
          case 'patch':
            result = await api.patch<T>(url, payload);
            break;
          case 'put':
            result = await api.put<T>(url, payload);
            break;
          case 'delete':
            result = await api.delete<T>(url);
            break;
          default:
            throw new Error(`Unknown method: ${method}`);
        }

        setData(result);
        onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        onError?.(error);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [url, method, onSuccess, onError]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, loading, error, execute, reset };
}
