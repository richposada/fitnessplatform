'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:3000';

export interface FeedNewPostEvent {
  postId: string;
  userId: string;
  eventType: string;
}

export function useFeedSocket(
  token: string | null,
  onNewPost: (event: FeedNewPostEvent) => void,
) {
  const socketRef = useRef<Socket | null>(null);
  const onNewPostRef = useRef(onNewPost);
  onNewPostRef.current = onNewPost;

  useEffect(() => {
    if (!token) return;

    const socket = io(`${WS_URL}/feed`, {
      auth: { token },
      transports: ['websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      console.debug('[FeedSocket] connected');
    });

    socket.on('feed.new_post', (data: FeedNewPostEvent) => {
      onNewPostRef.current(data);
    });

    socket.on('connect_error', (err) => {
      console.warn('[FeedSocket] connect_error:', err.message);
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);
}
