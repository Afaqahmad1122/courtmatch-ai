import http from './../axios';
import {getUserSocket, emitWithAck} from '../../socket';

export const getAllUserChats = ({clubId, signal}: {clubId: number; signal?: AbortSignal}) =>
  http.get('/chat/withImage', {}, {facility_id: clubId}, signal);

// Socket RPC first, falls back to the REST call above if the socket is down
// — result is wrapped in { data } to match the shape callers already read
// from the REST response.
export const getAllUserChatsRpc = async ({
  userId,
  clubId,
  signal,
}: {
  userId: number;
  clubId: number;
  signal?: AbortSignal;
}) => {
  try {
    const payload = await emitWithAck(getUserSocket(userId), 'getAllUserChatsWithImage', {
      facilityId: clubId,
    });
    return {data: payload};
  } catch (err) {
    return getAllUserChats({clubId, signal});
  }
};

export const getChatMessages = (id, page, total) =>
  http.get('/chat/' + id, {params: {t: total, p: page}});
export const getEventChatMessages = (id, page, total) =>
  http.get('/chat/event/' + id, {params: {t: total, p: page}});
export const getChatMessagesMore = (id, page, total) =>
  http.get('/chat/' + id, {params: {t: total, p: page}});

export const createChat = ({participants, messages, facilityId, eventId}) =>
  http.post('/chat', {participants, messages, facilityId, eventId});

export const createGroupChat = payload =>
  http.post('/chat/group', payload, {
    'Content-type': 'multipart/form-data',
  });

export const updateGroupChat = payload =>
  http.put(
    '/chat',
    payload,
    {},
    {
      'Content-type': 'multipart/form-data',
    },
  );

export const createMessage = ({chatId, body, matchIds, reservationIds, poll}) =>
  http.post('/chat/message', {chatId, body, matchIds, reservationIds, poll});

export const votePollOption = ({id, optionId}) =>
  http.put('/chat/message/' + id + '/poll/vote', {optionId});

export const retractPollVote = ({id}) =>
  http.delete('/chat/message/' + id + '/poll/vote', {});

export const endPoll = ({id}) =>
  http.put('/chat/message/' + id + '/poll/end', {});

export const resumePoll = ({id}) =>
  http.put('/chat/message/' + id + '/poll/resume', {});

export const getPollResults = ({id}) =>
  http.get('/chat/message/' + id + '/poll/results');

export const createAttachment = ({messageId, data}) =>
  http.post('/chat/message/' + messageId + '/attachment', data, {
    'Content-Type': 'multipart/form-data',
  });

export const blockFriendApi = ({id}) => http.post('user/' + id + '/block/1');
export const unblockFriendApi = ({id}) => http.post('user/' + id + '/block/0');

export const replyMessage = ({chatId, body, replyTo}) =>
  http.post('/chat/message', {chatId, body, replyTo});

export const updateMessage = ({chatId, mId, body}) =>
  http.put('/chat/message', {chatId, _id: mId, body});

export const reactMessage = ({chatId, id, code}) =>
  http.put('/chat/message/' + id + '/react/' + code, {chatId});

export const deleteReact = ({chatId, id}) =>
  http.delete('/chat/message/' + id + '/react', {chatId});

export const muteChat = ({id}) => http.put('/chat/' + id + '/mute');

export const unmuteChat = ({id}) => http.put('/chat/' + id + '/unmute');

export const deleteMessage = ({chatId, id}) =>
  http.delete('/chat/message/' + id, {chatId}, {chatId});
export const deleteChat = ({id}) => http.delete('/chat/' + id);

export const startTypingChat = ({id}) =>
  http.put('/chat/' + id + '/istyping/1');

export const stopTypingChat = ({id}) => http.put('/chat/' + id + '/istyping/0');

export const getMessageComments = ({messageId, page = 0, take = 100}) =>
  http.get('/chat/message/' + messageId + '/comments', {page, take});

export const createMessageComment = ({messageId, text}) =>
  http.post('/chat/message/' + messageId + '/comments', {text});

export const updateMessageComment = ({commentId, text}) =>
  http.patch('/chat/comment/' + commentId, {text});

export const deleteMessageComment = ({commentId}) =>
  http.delete('/chat/comment/' + commentId);

export const reactMessageComment = ({commentId, code}) =>
  http.put('/chat/comment/' + commentId + '/react/' + code, {});

export const deleteMessageCommentReaction = ({commentId}) =>
  http.delete('/chat/comment/' + commentId + '/react');
